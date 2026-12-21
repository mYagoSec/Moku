<script lang="ts">
  import { titleSimilarity } from "#lib/core/titles.ts";
  import { X, MagnifyingGlass, CircleNotch, ArrowRight, Check, Warning } from "phosphor-svelte";
  import { onDestroy, untrack } from "svelte";
  import { tsunagu }        from "#lib/server-adapters/tsunagu/index.ts";
  import { migrateMedia }   from "#lib/components/shared/manga/lib/migrateMedia.ts";
  import Thumbnail          from "#lib/components/shared/manga/Thumbnail.svelte";
  import ChapterCompleteness from "#lib/components/shared/manga/ChapterCompleteness.svelte";
  import { loadChapterInventory } from "#lib/core/chapterInventory.ts";
  import ExtensionIcon      from "#lib/components/extensions/ExtensionIcon.svelte";
  import { resolvedCover }  from "#lib/core/cover/coverResolver.ts";
  import { settingsState } from "#lib/state/settings.svelte.ts";
  import { canonicalLang, LANG_ALL } from "#lib/core/lang.ts";
  import { normalizeGlobalSourceLanguageSettings } from "#lib/components/browse/lib/sourceParticipation.ts";
  import type { Manga, Chapter } from "#lib/types/index.ts";
  import type { Extension, PreviewChapter, MangaInfo } from "#lib/server-adapters/types.ts";
  import { t } from "#lib/i18n/index.svelte.ts";
  import { GraphQLError } from "#lib/graphql/client.ts";
  import { mapEntryToManga } from "#lib/core/manga.ts";
  import { seriesState } from "#lib/state/series.svelte.ts";

  interface Props {
    manga:           Manga;
    currentChapters: Chapter[];
    onClose:         () => void;
    onMigrated:      (newManga: Manga) => void;
    onShowEntry:     (destination: Manga) => void;
    mode?:           "switch" | "add";
    sourceRouteExtensionId?: string;
    sourceRouteEntryId?: string;
    onReturnToSearch?: () => void;
  }
  let { manga, currentChapters, onClose, onMigrated, onShowEntry, onReturnToSearch, mode = "switch", sourceRouteExtensionId, sourceRouteEntryId }: Props = $props();

  // Servers with title sources keep the old source attached when switching.
  const keepsOldSource = $derived(!!manga.sources);
  const attachedExtensions = $derived(new Set((manga.sources ?? []).map(s => s.extensionId).filter((id): id is string => !!id)));

  type Step = "source" | "search" | "confirm";
  const STEPS = ["source", "search", "confirm"] as const satisfies Step[];

  interface SearchHit {
    id:            string;
    sourceEntryId: string;
    title:         string;
    coverUrl:      string | null;
    similarity:    number;
    extension:     Extension;
  }

  interface Match {
    hit:          SearchHit;
    chapters:     PreviewChapter[];
    chapterCount: number;
    details:      MangaInfo;
    readCount:    number;
    similarity:   number;
  }


  const savedMigrationSession = untrack(() => {
    const session = seriesState.migrationSession;
    return session?.sourceMediaId === manga.id && session.mode === mode ? session : null;
  });

  function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }

  let step: Step                      = $state(savedMigrationSession ? "search" : "source");
  let extensions: Extension[]         = $state([]);
  let loadingSources                  = $state(true);
  let selectedExtension: Extension | null = $state(
    savedMigrationSession?.selectedExtensionId
      ? savedMigrationSession.results.find((hit) => hit.extension.id === savedMigrationSession.selectedExtensionId)?.extension ?? null
      : null,
  );
  let selectedLang                    = $state(savedMigrationSession?.selectedLang ?? LANG_ALL);
  let langStripEl: HTMLDivElement | undefined = $state();
  let resultsEl: HTMLDivElement | undefined = $state();
  let restoreResultsScrollTop = $state(savedMigrationSession?.resultsScrollTop ?? 0);
  let langStripOverflow = $state(false);

  const stepIdx        = $derived(STEPS.indexOf(step));
  const availableLangs = $derived.by(() => {
    const langs = Array.from(new Set<string>(extensions.map(e => e.lang))).sort();
    const en = langs.indexOf("en");
    if (en > 0) { langs.splice(en, 1); langs.unshift("en"); }
    return langs;
  });
  const hasMultipleLangs = $derived(availableLangs.length > 1);

  $effect(() => {
    const el = langStripEl;
    void availableLangs.length;
    if (!el) {
      langStripOverflow = false;
      return;
    }
    const measure = () => {
      langStripOverflow = el.scrollWidth > el.clientWidth + 1;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });
  // Keep every installed extension as an independent destination, even when
  // the extension name is the same in multiple languages.
  const visibleExtensions = $derived.by(() =>
    selectedLang === "all" ? extensions : extensions.filter((extension) => extension.lang === selectedLang)
  );

  const groupedResults = $derived.by(() =>
    visibleExtensions
      .map((extension) => ({
        extension,
        hits: results.filter((hit) => hit.extension.id === extension.id).sort((a, b) => b.similarity - a.similarity),
        error: searchErrors.find((entry) => entry.source.id === extension.id)?.message ?? null,
      }))
      .filter((group) => group.hits.length > 0 || !!group.error)
  );

  let query          = $state(untrack(() => savedMigrationSession?.query ?? manga.title));
  let results: SearchHit[] = $state(savedMigrationSession?.results ?? []);
  let searching      = $state(false);
  let searchingSourceCount = $state(0);
  let searchErrors: { source: Extension; message: string }[] = $state(savedMigrationSession?.searchErrors ?? []);
  let searchAbort: AbortController | null = null;
  let searchRun = 0;
  let selectedMatch: Match | null = $state<Match | null>(null);
  let loadingMatchId: string | null = $state(null);
  let migrating      = $state(false);
  let error: string | null = $state(null);
  // The picked entry belongs to a title matched to a different work; adding it again merges anyway.
  let forceAdd = $state(false);

  const readCount = $derived(currentChapters.filter(c => c.read).length);
  // Migration compares source inventories: every chapter record counts, even repeated numbers.
  const totalCount = $derived(currentChapters.length);
  const chapterDiff = $derived(selectedMatch ? selectedMatch.chapterCount - totalCount : 0);
  const chapterDiffAbs = $derived(Math.abs(chapterDiff));

  $effect(() => {
    const element = resultsEl;
    const target = restoreResultsScrollTop;
    if (step !== "search" || loadingSources || !element || target <= 0) return;
    const frame = requestAnimationFrame(() => {
      if (resultsEl !== element || restoreResultsScrollTop !== target) return;
      element.scrollTop = target;
      restoreResultsScrollTop = 0;
    });
    return () => cancelAnimationFrame(frame);
  });

  function showEntry(hit: SearchHit) {
    const extension = hit.extension;
    const extensionId = extension.id;
    seriesState.migrationSession = {
      sourceMediaId: manga.id,
      sourceExtensionId: sourceRouteExtensionId ?? manga.extensionId ?? manga.sourceId ?? "_",
      sourceEntryId: sourceRouteEntryId ?? manga.sourceEntryId ?? "_",
      mode,
      query,
      results,
      searchErrors,
      selectedExtensionId: selectedExtension?.id ?? null,
      selectedLang,
      resultsScrollTop: resultsEl?.scrollTop ?? 0,
      contentType: manga.contentType ?? "MANGA",
      sourceChapterCount: mode === "switch" ? currentChapters.length : undefined,
      stage: "candidate",
      target: { mediaId: hit.id, extensionId, sourceEntryId: hit.sourceEntryId, title: hit.title, coverUrl: hit.coverUrl },
    };
    onShowEntry({
      id: hit.id,
      title: hit.title,
      thumbnailUrl: hit.coverUrl ?? "",
      inLibrary: false,
      contentType: extension.contentType,
      sourceId: extension.id,
      sourceEntryId: hit.sourceEntryId,
      extensionId,
      sourceName: extension.displayName || extension.name,
      source: { id: extension.id, name: extension.name, displayName: extension.displayName, iconUrl: extension.iconUrl },
    });
  }

  function scrollLangStrip(dir: -1 | 1) {
    if (!langStripEl) return;
    const chips   = Array.from(langStripEl.children) as HTMLElement[];
    const viewEnd = langStripEl.scrollLeft + langStripEl.clientWidth;
    if (dir === 1) {
      const next = chips.find(c => c.offsetLeft + c.offsetWidth > viewEnd + 2);
      if (next) langStripEl.scrollTo({ left: next.offsetLeft, behavior: "smooth" });
    } else {
      const prev = [...chips].reverse().find(c => c.offsetLeft < langStripEl!.scrollLeft - 2);
      if (prev) langStripEl.scrollTo({ left: prev.offsetLeft + prev.offsetWidth - langStripEl.clientWidth, behavior: "smooth" });
    }
  }

  $effect(() => {
    tsunagu.installedExtensions()
      .then((all) => {
        const enabledLanguages = normalizeGlobalSourceLanguageSettings(
          settingsState.settings.enabledExtensionLangs,
          settingsState.settings.extensionLanguageOrder,
        ).enabledExtensionLangs;
        const filtered = all.filter(e =>
          e.id !== manga.sourceId &&
          (mode !== "add" || !attachedExtensions.has(e.id)) &&
          (!manga.contentType || e.contentType === manga.contentType) &&
          enabledLanguages.includes(canonicalLang(e.lang))
        );
        extensions = filtered;

        if (savedMigrationSession) {
          // Restore Add Source state, or resolve the selected Global Search candidate for confirmation.
          selectedLang = savedMigrationSession.selectedLang || LANG_ALL;
          selectedExtension = savedMigrationSession.selectedExtensionId
            ? filtered.find((extension) => extension.id === savedMigrationSession.selectedExtensionId)
              ?? savedMigrationSession.results.find((hit) => hit.extension.id === savedMigrationSession.selectedExtensionId)?.extension
              ?? null
            : null;

          if (savedMigrationSession.mode === "switch" &&
              savedMigrationSession.stage === "confirm" &&
              savedMigrationSession.target) {
            const target = savedMigrationSession.target;
            const targetExtension = filtered.find((extension) =>
              extension.id === target.extensionId || extension.packageName === target.extensionId
            );
            if (targetExtension) {
              void selectMatch({
                id: target.mediaId,
                sourceEntryId: target.sourceEntryId,
                title: target.title,
                coverUrl: target.coverUrl ?? null,
                similarity: titleSimilarity(manga.title, target.title),
                extension: targetExtension,
              });
            } else {
              error = t("shared.migrate.targetUnavailable");
              step = "search";
            }
          }
        } else {
          selectedLang = LANG_ALL;
        }
      })
      .catch(console.error)
      .finally(() => { loadingSources = false; });

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toSearchHits(ext: Extension, rows: { id: string; externalId: string; title: string; thumbnailUrl: string | null }[]): SearchHit[] {
    return rows.map((row) => ({
      id: row.id,
      sourceEntryId: row.externalId,
      title: row.title,
      coverUrl: row.thumbnailUrl ?? null,
      similarity: titleSimilarity(manga.title, row.title),
      extension: ext,
    })).sort((a, b) => b.similarity - a.similarity);
  }

  async function searchSources(sources: Extension[], q: string) {
    const searchQuery = q.trim();
    if (!searchQuery || !sources.length) return;
    searchAbort?.abort();
    const ctrl = new AbortController();
    searchAbort = ctrl;
    const run = ++searchRun;
    results = [];
    searchErrors = [];
    error = null;
    searching = true;
    searchingSourceCount = sources.length;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(4, sources.length) }, async () => {
      while (!ctrl.signal.aborted && run === searchRun) {
        const index = cursor++;
        if (index >= sources.length) return;
        const source = sources[index];
        try {
          const response = await tsunagu.search(source.packageName ?? source.id, searchQuery, 1, undefined, ctrl.signal);
          if (ctrl.signal.aborted || run !== searchRun) return;
          results = [...results, ...toSearchHits(source, response.results)];
        } catch (cause: any) {
          if (ctrl.signal.aborted || run !== searchRun || cause?.name === "AbortError") return;
          searchErrors = [...searchErrors, { source, message: String(cause?.message ?? cause) }];
        } finally {
          if (!ctrl.signal.aborted && run === searchRun) searchingSourceCount = Math.max(0, searchingSourceCount - 1);
        }
      }
    });
    await Promise.all(workers);
    if (!ctrl.signal.aborted && run === searchRun) {
      searching = false;
      searchAbort = null;
      if (!results.length && !searchErrors.length) error = t("shared.migrate.noResults");
    }
  }

  async function searchSource(ext: Extension, q: string) {
    selectedExtension = ext;
    await searchSources([ext], q);
  }

  async function searchAllSources() {
    selectedExtension = null;
    step = "search";
    await searchSources(visibleExtensions, query);
  }

  function pickSource(ext: Extension) {
    selectedExtension = ext;
    step = "search";
    void searchSource(ext, query);
  }

  async function selectMatch(hit: SearchHit) {
    searchAbort?.abort();
    searchAbort = null;
    searchRun++;
    searching = false;
    searchingSourceCount = 0;
    selectedExtension = hit.extension;
    loadingMatchId = hit.extension.id + ":" + hit.sourceEntryId;
    error = null;
    try {
      // Resolve metadata and the chapter inventory together, without a second
      // request for the same title.
      const extensionId = hit.extension.id;
      const inventory = await loadChapterInventory(
        extensionId,
        hit.sourceEntryId,
        () => tsunagu.mangaInfo(extensionId, hit.sourceEntryId, true),
      );
      const details = inventory.details;
      const chapters = (details.chapters ?? []).map((chapter) => ({
        externalId: chapter.externalId,
        title: chapter.title,
        number: chapter.number,
        sourceOrder: chapter.sourceOrder,
        uploadedAt: chapter.uploadedAt,
      }));
      const matchReadCount = chapters.filter((chapter: PreviewChapter) => {
        if (chapter.number == null) return false;
        const old = currentChapters.find((candidate) =>
          candidate.chapterNumber != null && Math.abs(candidate.chapterNumber - chapter.number!) < 0.01
        );
        return old?.read;
      }).length;
      // The full inventory list is authoritative, including numbered duplicates and extras.
      const chapterCount = Array.isArray(details.chapters)
        ? chapters.length
        : Math.max(0, Math.trunc(details.chapterCount ?? 0));
      selectedMatch = { hit, details, chapters, chapterCount, readCount: matchReadCount, similarity: hit.similarity };
      step = "confirm";
    } catch (cause: any) {
      error = String(cause?.message ?? cause);
    } finally {
      loadingMatchId = null;
    }
  }

  async function retrySourceSearch(source: Extension) {
    const searchQuery = query.trim();
    if (!searchQuery || searching) return;
    searchAbort?.abort();
    const ctrl = new AbortController();
    searchAbort = ctrl;
    const run = ++searchRun;
    searchErrors = searchErrors.filter((entry) => entry.source.id !== source.id);
    searching = true;
    searchingSourceCount = 1;
    try {
      const response = await tsunagu.search(source.packageName ?? source.id, searchQuery, 1, undefined, ctrl.signal);
      if (ctrl.signal.aborted || run !== searchRun) return;
      const nextHits = toSearchHits(source, response.results);
      results = [...results.filter((hit) => hit.extension.id !== source.id), ...nextHits];
    } catch (cause: any) {
      if (!ctrl.signal.aborted && run === searchRun && cause?.name !== "AbortError") {
        searchErrors = [...searchErrors, { source, message: String(cause?.message ?? cause) }];
      }
    } finally {
      if (!ctrl.signal.aborted && run === searchRun) {
        searchingSourceCount = 0;
        searching = false;
        searchAbort = null;
      }
    }
  }

  onDestroy(() => searchAbort?.abort());

  async function migrate() {
    if (!selectedMatch || migrating) return;
    const destination = selectedMatch.hit.extension;
    selectedExtension = destination;
    const fromMediaId = manga.id;
    migrating = true; error = null;
    if (mode === "add") {
      try {
        await tsunagu.addMediaSource(fromMediaId, destination.id, selectedMatch.hit.sourceEntryId, false, forceAdd);
        onMigrated(manga);
      } catch (e: any) {
        if (e instanceof GraphQLError && e.code === "DIFFERENT_WORKS") {
          forceAdd = true;
          error = t("shared.migrate.differentWorks");
        } else {
          error = e.message;
        }
        migrating = false;
      }
      return;
    }
    try {
      const { entry } = await migrateMedia(
        fromMediaId,
        destination.id,
        selectedMatch.hit.sourceEntryId,
      );
      onMigrated(mapEntryToManga(entry));
    } catch (e: any) {
      error = e.message;
      migrating = false;
    }
  }
</script>

<div class="overlay" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={manga.title}>

    <div class="modal-header">
      <div class="manga-context">
        <div class="manga-context-cover">
          <Thumbnail src={resolvedCover(manga.id, manga.thumbnailUrl)} alt={manga.title} class="ctx-cover" />
        </div>
        <div class="manga-context-info">
          <span class="modal-eyebrow">{mode === "add" ? t("shared.migrate.addEyebrow") : t("shared.migrate.eyebrow")}</span>
          <span class="modal-title">{manga.title}</span>
          {#if manga.sourceName || manga.source?.displayName}
            <span class="modal-source">{manga.sourceName ?? manga.source?.displayName}</span>
          {/if}
        </div>
      </div>
      <button class="close-btn" onclick={onClose}><X size={14} weight="light" /></button>
    </div>

    <div class="steps">
      {#each STEPS as st, i}
        <div class="step" class:step-active={step === st} class:step-done={i < stepIdx}>
          <span class="step-dot">
            {#if i < stepIdx}<Check size={9} weight="bold" />{:else}{i + 1}{/if}
          </span>
          <span class="step-label">
            {st === "source" ? t("shared.migrate.stepSource") : st === "search" ? (selectedExtension?.name ?? t("common.search")) : t("common.confirm")}
          </span>
        </div>
      {/each}
    </div>

    <div class="body">

      {#if step === "source"}
        {#if loadingSources}
          <div class="centered">
            <CircleNotch size={16} weight="light" class="anim-spin" style="color:var(--text-faint)" />
          </div>
        {:else if extensions.length === 0}
          <div class="centered"><span class="hint">{t("shared.migrate.noSources")}</span></div>
        {:else}
          {#if hasMultipleLangs}
            <div class="src-lang-bar">
              {#if langStripOverflow}
                <button class="src-lang-nav" onclick={() => scrollLangStrip(-1)}>‹</button>
              {/if}
              <div class="src-lang-chips" bind:this={langStripEl}>
                <button class="src-lang-chip" class:src-lang-chip-active={selectedLang === "all"} onclick={() => selectedLang = "all"}>{t("common.all")}</button>
                {#each availableLangs as lang}
                  <button class="src-lang-chip" class:src-lang-chip-active={selectedLang === lang} onclick={() => selectedLang = lang}>
                    {lang.toUpperCase()}
                  </button>
                {/each}
              </div>
              {#if langStripOverflow}
                <button class="src-lang-nav" onclick={() => scrollLangStrip(1)}>›</button>
              {/if}
            </div>
          {/if}
          <div class="source-list">
            <button class="search-all-sources" onclick={searchAllSources} disabled={!query.trim() || searching}>
              {#if searching}<CircleNotch size={13} weight="light" class="anim-spin" />{:else}<MagnifyingGlass size={13} weight="light" />{/if}
              {t("shared.migrate.searchAllSources", { count: visibleExtensions.length })}
            </button>
            {#each visibleExtensions as ext}
              <button class="source-row" class:source-row-active={selectedExtension?.id === ext.id} onclick={() => pickSource(ext)}>
                <div class="source-icon-wrap">
                  <ExtensionIcon src={ext.iconUrl} alt={ext.name} class="source-icon" size={28} />
                </div>
                <div class="source-info">
                  <span class="source-name">{ext.name}</span>
                  <span class="source-meta">{ext.lang.toUpperCase()}</span>
                </div>
                <ArrowRight size={13} weight="light" class="source-arrow" />
              </button>
            {/each}
          </div>
        {/if}

      {:else if step === "search"}
        <div class="search-step">
          {#if selectedExtension}
            <div class="search-context">
              <div class="source-icon-wrap" style="width:20px;height:20px;border-radius:var(--radius-sm)">
                <ExtensionIcon src={selectedExtension.iconUrl} alt={selectedExtension.name} class="search-context-icon" size={20} />
              </div>
              <span class="search-context-name">{selectedExtension.name}</span>
              <button class="search-context-change" onclick={() => { searchAbort?.abort(); selectedExtension = null; step = "source"; }}>{t("shared.migrate.change")}</button>
            </div>
          {:else}
            <div class="search-context">
              <span class="search-context-name">{t("shared.migrate.searchingAllSources")}</span>
              <button class="search-context-change" onclick={() => { searchAbort?.abort(); step = "source"; }}>{t("shared.migrate.change")}</button>
            </div>
          {/if}

          <div class="search-row">
            <div class="search-bar">
              <MagnifyingGlass size={13} weight="light" class="search-icon" />
              <input
                class="search-input"
                bind:value={query}
                onkeydown={(e) => e.key === "Enter" && (selectedExtension ? searchSource(selectedExtension, query) : searchAllSources())}
                placeholder={t("shared.migrate.searchPlaceholder")}
                {@attach (el) => el.focus()} />
            </div>
            <button class="search-btn"
              onclick={() => selectedExtension ? searchSource(selectedExtension, query) : searchAllSources()}
              disabled={searching || !query.trim()}>
              {#if searching}
                <CircleNotch size={13} weight="light" class="anim-spin" />
              {:else}
                <MagnifyingGlass size={12} weight="bold" /> {t("common.search")}
              {/if}
            </button>
          </div>

          {#if error}<p class="error"><Warning size={13} weight="light" /> {error}</p>{/if}

          <div class="results" bind:this={resultsEl}>
            {#if searching && results.length === 0}
              <div class="search-progress">
                <CircleNotch size={13} weight="light" class="anim-spin" />
                {t("shared.migrate.searchingSourcesProgress", { remaining: searchingSourceCount })}
              </div>
              {#each Array(5) as _}
                <div class="sk-result">
                  <div class="skeleton sk-cover"></div>
                  <div class="sk-meta">
                    <div class="skeleton sk-line" style="width:60%"></div>
                    <div class="skeleton sk-line" style="width:35%"></div>
                  </div>
                </div>
              {/each}
            {:else}
              {#each groupedResults as group (group.extension.id)}
                {#if group.hits.length > 0 || group.error}
                  <section class="migration-source-group">
                    <div class="migration-source-heading">
                      <ExtensionIcon src={group.extension.iconUrl} alt={group.extension.name} size={20} />
                      <div class="migration-source-heading-info">
                        <strong>{group.extension.name}</strong>
                        <small>{group.extension.lang.toUpperCase()} · {group.hits.length}</small>
                      </div>
                      {#if group.error}<span class="migration-source-error">{group.error}</span>{/if}
                    </div>
                    {#each group.hits as hit, idx (hit.extension.id + ":" + hit.sourceEntryId)}
                      <div class="result-row">
                        <div class="result-cover-wrap">
                          <Thumbnail src={hit.coverUrl ?? ""} alt={hit.title} class="result-cover" />
                        </div>
                        <div class="result-info">
                          <span class="result-title">{hit.title}</span>
                          <ChapterCompleteness extensionId={hit.extension.id} sourceEntryId={hit.sourceEntryId} />
                          <div class="result-meta">
                            {#if idx === 0 && hit.similarity > 0.5}
                              <span class="best-match">{t("shared.migrate.bestMatch")}</span>
                            {/if}
                            <span class="sim-bar"><span class="sim-fill" style="width:{Math.round(hit.similarity * 100)}%"></span></span>
                            <span class="sim-label">{Math.round(hit.similarity * 100)}%</span>
                          </div>
                        </div>
                        <div class="result-actions">
                          <button class="result-action result-show-btn" type="button" onclick={() => showEntry(hit)} disabled={loadingMatchId !== null || searching}>
                            {t("shared.migrate.showEntry")}
                          </button>
                          <button class="result-action result-migrate-btn" type="button" onclick={() => selectMatch(hit)} disabled={loadingMatchId !== null || searching}>
                            {#if loadingMatchId === hit.extension.id + ":" + hit.sourceEntryId}
                              <CircleNotch size={12} weight="light" class="anim-spin" />
                            {:else}
                              {t("shared.migrate.migrate")}
                            {/if}
                          </button>
                        </div>
                      </div>
                    {/each}
                    {#if group.error}
                      <button class="retry-source" onclick={() => retrySourceSearch(group.extension)}>{t("shared.migrate.retrySource")}</button>
                    {/if}
                  </section>
                {/if}
              {/each}
              {#if searching && results.length > 0}
                <div class="search-progress">
                  <CircleNotch size={13} weight="light" class="anim-spin" />
                  {t("shared.migrate.searchingSourcesProgress", { remaining: searchingSourceCount })}
                </div>
              {/if}
              {#if results.length === 0 && !error && !searching && searchErrors.length === 0}
                <div class="centered">
                  <span class="hint">{query ? t("shared.migrate.noResults") : t("shared.migrate.enterTitle")}</span>
                </div>
              {/if}
              {#if searchErrors.length > 0}
                <div class="search-errors-summary">{t("shared.migrate.sourceSearchErrors", { count: searchErrors.length })}</div>
              {/if}
            {/if}
          </div>
        </div>

      {:else if step === "confirm" && selectedMatch}
        <div class="confirm-step">
          <div class="confirm-row">
            <div class="confirm-manga">
              <div class="confirm-cover-wrap">
                <Thumbnail src={resolvedCover(manga.id, manga.thumbnailUrl)} alt={manga.title} class="confirm-cover" />
              </div>
              <p class="confirm-title">{manga.title}</p>
              <p class="confirm-source">{manga.sourceName ?? manga.source?.displayName ?? t("common.unknown")}</p>
              <span class="confirm-tag">{t("shared.migrate.current")}</span>
            </div>
            <div class="confirm-arrow-wrap">
              <ArrowRight size={18} weight="light" style="color:var(--text-faint)" />
            </div>
            <div class="confirm-manga">
              <div class="confirm-cover-wrap">
                <Thumbnail src={selectedMatch.hit.coverUrl ?? ""} alt={selectedMatch.hit.title} class="confirm-cover" />
              </div>
              <p class="confirm-title">{selectedMatch.hit.title}</p>
              <p class="confirm-source">{selectedMatch.hit.extension.name} · {selectedMatch.hit.extension.lang.toUpperCase()}</p>
              <span class="confirm-tag confirm-tag-new">{t("shared.migrate.new")}</span>
            </div>
          </div>

          <section class="migration-details">
            <div class="migration-detail-heading">{t("shared.migrate.destinationDetails")}</div>
            {#if selectedMatch.details.description}
              <p class="migration-description">{selectedMatch.details.description}</p>
            {/if}
            <div class="migration-detail-grid">
              {#if selectedMatch.details.author}<span><b>{t("shared.migrate.author")}:</b> {selectedMatch.details.author}</span>{/if}
              {#if selectedMatch.details.artist}<span><b>{t("shared.migrate.artist")}:</b> {selectedMatch.details.artist}</span>{/if}
              {#if selectedMatch.details.status}<span><b>{t("shared.migrate.status")}:</b> {selectedMatch.details.status}</span>{/if}
              {#if selectedMatch.details.genres.length > 0}<span><b>{t("shared.migrate.genres")}:</b> {selectedMatch.details.genres.join(", ")}</span>{/if}
              {#if selectedMatch.details.tags.length > 0}<span><b>{t("shared.migrate.tags")}:</b> {selectedMatch.details.tags.join(", ")}</span>{/if}
            </div>
            <div class="migration-chapter-sample">
              <b>{t("shared.migrate.chapterListPreview", { count: selectedMatch.chapterCount })}</b>
              {#each selectedMatch.chapters.slice(0, 8) as chapter, i (chapter.externalId + "-" + i)}
                <span>{chapter.number != null ? "#" + chapter.number : t("shared.migrate.specialChapter")} · {chapter.title || t("shared.migrate.untitledChapter")}</span>
              {/each}
              {#if selectedMatch.chapters.length > 8}<small>{t("shared.migrate.moreChapters", { count: selectedMatch.chapters.length - 8 })}</small>{/if}
            </div>
          </section>

          <div class="confirm-stats">
            <div class="stat-row">
              <span class="stat-label">{t("shared.migrate.titleMatch")}</span>
              <span class="stat-val"
                class:stat-good={selectedMatch.similarity > 0.7}
                class:stat-warn={selectedMatch.similarity > 0.4 && selectedMatch.similarity <= 0.7}
                class:stat-bad={selectedMatch.similarity <= 0.4}>
                {Math.round(selectedMatch.similarity * 100)}%
              </span>
            </div>
            <div class="stat-row">
              <span class="stat-label">{t("shared.migrate.chaptersOnNew")}</span>
              <span class="stat-val" class:stat-warn={chapterDiff < -5}>
                {selectedMatch.chapterCount}
                {#if chapterDiff !== 0}
                  <span class="chapter-diff">{t("shared.migrate.diffVsCurrent", { diff: chapterDiff > 0 ? `+${chapterDiff}` : chapterDiff })}</span>
                {/if}
              </span>
            </div>
            <div class="stat-row">
              <span class="stat-label">{t("shared.migrate.progressToCarry")}</span>
              <span class="stat-val">{selectedMatch.readCount} / {readCount}</span>
            </div>
          </div>

          {#if chapterDiffAbs > 5}
            <div class="warn-box">
              <Warning size={13} weight="light" />
              {t("shared.migrate.chapterCountDifference", { current: totalCount, target: selectedMatch.chapterCount })}
            </div>
          {/if}

          <p class="confirm-note">{mode === "add" ? t("shared.migrate.addNote") : keepsOldSource ? t("shared.migrate.noteKeepsSource") : t("shared.migrate.note")}</p>

          {#if error}<p class="error"><Warning size={13} weight="light" /> {error}</p>{/if}

          <div class="confirm-actions">
            <button class="back-btn" onclick={() => {
              if (mode === "switch" && savedMigrationSession?.stage === "confirm" && onReturnToSearch) {
                onReturnToSearch();
                return;
              }
              step = "search";
              forceAdd = false;
              error = null;
            }} disabled={migrating}>{t("common.back")}</button>
            <button class="migrate-btn" onclick={migrate} disabled={migrating}>
              {#if migrating}
                <CircleNotch size={13} weight="light" class="anim-spin" /> {mode === "add" ? t("shared.migrate.adding") : t("shared.migrate.migrating")}
              {:else}
                <Check size={13} weight="bold" /> {mode === "add" ? (forceAdd ? t("shared.migrate.addAnyway") : t("shared.migrate.addSource")) : t("shared.migrate.migrate")}
              {/if}
            </button>
          </div>
        </div>
      {/if}

    </div>
  </div>
</div>

<style>
  .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: var(--z-modal); animation: fadeIn 0.1s ease both; }
  .modal { background: var(--bg-base); border: 1px solid var(--border-base); border-radius: var(--radius-xl); width: 520px; max-width: calc(100% - var(--sp-6)); max-height: calc(100% - var(--sp-8)); display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 8px 40px rgba(0,0,0,0.5); }

  .modal-header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-4) var(--sp-5); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; }
  .manga-context { display: flex; align-items: center; gap: var(--sp-3); min-width: 0; }
  .manga-context-cover { width: 36px; height: 54px; border-radius: var(--radius-sm); overflow: hidden; flex-shrink: 0; background: var(--bg-raised); border: 1px solid var(--border-dim); }
  :where(.manga-context-cover) :global(.ctx-cover) { width: 100%; height: 100%; object-fit: cover; }
  .manga-context-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .modal-eyebrow { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .modal-title  { font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-primary); letter-spacing: var(--tracking-tight); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .modal-source { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .close-btn { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: var(--radius-md); color: var(--text-faint); background: none; border: none; cursor: pointer; transition: color var(--t-base), background var(--t-base); flex-shrink: 0; margin-top: 2px; }
  .close-btn:hover { color: var(--text-muted); background: var(--bg-raised); }

  .steps { display: flex; align-items: center; gap: var(--sp-1); padding: var(--sp-3) var(--sp-5); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; }
  .step { display: flex; align-items: center; gap: var(--sp-2); opacity: 0.35; transition: opacity var(--t-base); }
  .step + .step::before { content: "›"; color: var(--text-faint); margin-right: var(--sp-1); font-size: var(--text-sm); opacity: 0.5; }
  .step-active { opacity: 1; }
  .step-done   { opacity: 0.55; }
  .step-dot { width: 18px; height: 18px; border-radius: 50%; background: var(--bg-raised); border: 1px solid var(--border-base); display: flex; align-items: center; justify-content: center; font-family: var(--font-ui); font-size: 10px; color: var(--text-faint); flex-shrink: 0; }
  .step-active .step-dot { background: var(--accent-muted); border-color: var(--accent-dim); color: var(--accent-fg); }
  .step-label { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--text-muted); }
  .step-active .step-label { color: var(--text-secondary); }

  .body { flex: 1; overflow: hidden; display: flex; flex-direction: column; min-height: 0; }
  .centered { flex: 1; display: flex; align-items: center; justify-content: center; padding: var(--sp-8); }
  .hint { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }

  .src-lang-bar { display: flex; align-items: center; gap: var(--sp-1); padding: var(--sp-2); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; }
  .src-lang-nav { display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; flex-shrink: 0; border-radius: var(--radius-sm); border: 1px solid var(--border-dim); background: none; color: var(--text-faint); font-size: 15px; line-height: 1; cursor: pointer; transition: color var(--t-base), background var(--t-base); }
  .src-lang-nav:hover { color: var(--text-muted); background: var(--bg-raised); }
  .src-lang-chips { display: flex; align-items: center; gap: var(--sp-1); flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .src-lang-chips::-webkit-scrollbar { display: none; }
  .src-lang-chip { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); padding: 3px 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-dim); background: none; color: var(--text-faint); cursor: pointer; white-space: nowrap; flex-shrink: 0; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .src-lang-chip:hover { color: var(--text-muted); background: var(--bg-raised); }
  .src-lang-chip-active { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }

  .source-list { flex: 1; overflow-y: auto; padding: var(--sp-2); display: flex; flex-direction: column; gap: 1px; }
  .source-row { display: flex; align-items: center; gap: var(--sp-3); padding: 8px var(--sp-3); border-radius: var(--radius-md); border: 1px solid transparent; background: none; text-align: left; width: 100%; cursor: pointer; transition: background var(--t-fast), border-color var(--t-fast); }
  .source-row:hover { background: var(--bg-raised); border-color: var(--border-dim); }
  .source-row-active { background: var(--accent-muted); border-color: var(--accent-dim); }
  .source-icon-wrap { width: 28px; height: 28px; border-radius: var(--radius-md); overflow: hidden; flex-shrink: 0; background: var(--bg-raised); }
  :where(.source-icon-wrap) :global(.source-icon) { width: 100%; height: 100%; object-fit: cover; }
  .source-info { flex: 1; display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
  .source-name { font-size: var(--text-sm); font-weight: var(--weight-medium); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .source-meta { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  :where(.source-row) :global(.source-arrow) { color: var(--text-faint); opacity: 0; transition: opacity var(--t-base); flex-shrink: 0; }
  .source-row:hover :global(.source-arrow) { opacity: 1; }

  .search-step { flex: 1; overflow: hidden; display: flex; flex-direction: column; gap: var(--sp-3); padding: var(--sp-3) var(--sp-4); }
  .search-context { display: flex; align-items: center; gap: var(--sp-2); padding: 6px var(--sp-3); background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-md); flex-shrink: 0; }
  :where(.search-context) :global(.search-context-icon) { width: 100%; height: 100%; object-fit: cover; }
  .search-context-name { flex: 1; font-size: var(--text-sm); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .search-context-change { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--accent-fg); background: none; border: none; cursor: pointer; padding: 0; flex-shrink: 0; opacity: 0.8; transition: opacity var(--t-base); }
  .search-context-change:hover { opacity: 1; }
  .search-row { display: flex; align-items: center; gap: var(--sp-2); flex-shrink: 0; }
  .search-bar { flex: 1; display: flex; align-items: center; gap: var(--sp-2); background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-md); padding: 0 var(--sp-3) 0 var(--sp-2); transition: border-color var(--t-base); }
  .search-bar:focus-within { border-color: var(--border-strong); }
  :where(.search-bar) :global(.search-icon) { color: var(--text-faint); flex-shrink: 0; }
  .search-input { flex: 1; background: none; border: none; outline: none; color: var(--text-primary); font-size: var(--text-sm); padding: 7px 0; }
  .search-input::placeholder { color: var(--text-faint); }
  .search-btn { font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 6px 12px; border-radius: var(--radius-md); background: var(--accent-muted); color: var(--accent-fg); border: 1px solid var(--accent-dim); cursor: pointer; flex-shrink: 0; display: flex; align-items: center; gap: var(--sp-1); transition: filter var(--t-base); }
  .search-btn:hover:not(:disabled) { filter: brightness(1.1); }
  .search-btn:disabled { opacity: 0.4; cursor: default; }

  .search-all-sources { display: inline-flex; align-items: center; justify-content: center; gap: var(--sp-2); width: 100%; margin: var(--sp-2) 0; padding: 9px 12px; border: 1px solid var(--accent-dim); border-radius: var(--radius-md); background: var(--accent-muted); color: var(--accent-fg); font-size: var(--text-xs); cursor: pointer; }
  .search-all-sources:disabled { opacity: .45; cursor: default; }
  .migration-source-group { padding: 8px 0; border-bottom: 1px solid var(--border-dim); }
  .migration-source-heading { display: flex; align-items: center; gap: 8px; padding: 5px 3px 8px; }
  .migration-source-heading-info { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 2px; }
  .migration-source-heading-info strong { color: var(--text-secondary); font-size: var(--text-xs); font-weight: var(--weight-medium); }
  .migration-source-heading-info small { color: var(--text-faint); font-size: 10px; }
  .migration-source-error { color: var(--color-error); font-size: 10px; max-width: 45%; overflow: hidden; text-overflow: ellipsis; }
  .retry-source { margin: 4px 0 0 30px; border: 0; background: none; color: var(--accent-fg); font-size: var(--text-xs); cursor: pointer; }
  .search-progress { display: flex; align-items: center; gap: 8px; padding: 8px 3px; color: var(--text-faint); font-size: var(--text-xs); }
  .search-errors-summary { padding: 8px 3px; color: var(--text-faint); font-size: 10px; }
  .migration-details { display: flex; flex-direction: column; gap: 8px; margin: var(--sp-3) 0; padding: var(--sp-3); border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-surface); }
  .migration-detail-heading { color: var(--text-faint); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .migration-description { margin: 0; max-height: 100px; overflow: auto; color: var(--text-muted); font-size: var(--text-xs); line-height: 1.5; white-space: pre-wrap; }
  .migration-detail-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(170px,1fr)); gap: 5px 10px; color: var(--text-muted); font-size: var(--text-xs); }
  .migration-detail-grid b { color: var(--text-faint); font-weight: var(--weight-medium); }
  .migration-chapter-sample { display: flex; flex-direction: column; gap: 4px; padding-top: 7px; border-top: 1px solid var(--border-dim); color: var(--text-muted); font-size: var(--text-xs); }
  .migration-chapter-sample b { color: var(--text-faint); font-weight: var(--weight-medium); }
  .migration-chapter-sample small { color: var(--text-faint); }
  .results { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 1px; }
  .result-row { display: flex; align-items: center; gap: var(--sp-3); padding: 7px var(--sp-2); border-radius: var(--radius-md); transition: background var(--t-fast); }
  .result-row:hover { background: var(--bg-raised); }
  .result-actions { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
  .result-action { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 9px; border-radius: var(--radius-md); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); white-space: nowrap; cursor: pointer; transition: background var(--t-fast), border-color var(--t-fast), color var(--t-fast); }
  .result-action:disabled { opacity: .45; cursor: default; }
  .result-show-btn { border: 1px solid var(--border-dim); background: none; color: var(--text-muted); }
  .result-show-btn:hover:not(:disabled) { background: var(--bg-overlay); border-color: var(--border-strong); color: var(--text-primary); }
  .result-migrate-btn { border: 1px solid var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); }
  .result-migrate-btn:hover:not(:disabled) { border-color: var(--accent); background: var(--accent-dim); }
  @media (max-width: 620px) {
    .result-row { flex-wrap: wrap; }
    .result-info { flex-basis: calc(100% - 54px); }
    .result-actions { width: 100%; padding-left: 48px; }
    .result-action { flex: 1; }
  }
  .result-cover-wrap { width: 36px; height: 54px; border-radius: var(--radius-sm); overflow: hidden; background: var(--bg-raised); border: 1px solid var(--border-dim); flex-shrink: 0; }
  :where(.result-cover-wrap) :global(.result-cover) { width: 100%; height: 100%; object-fit: cover; }
  .result-info { flex: 1; display: flex; flex-direction: column; gap: 4px; overflow: hidden; min-width: 0; }
  .result-title { font-size: var(--text-sm); color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .result-meta { display: flex; align-items: center; gap: var(--sp-2); }
  .best-match { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--accent-fg); flex-shrink: 0; }
  .sim-bar { width: 40px; height: 3px; background: var(--bg-overlay); border-radius: var(--radius-full); overflow: hidden; flex-shrink: 0; }
  .sim-fill { display: block; height: 100%; background: var(--accent); border-radius: var(--radius-full); }
  .sim-label { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); white-space: nowrap; }

  .sk-result { display: flex; align-items: center; gap: var(--sp-3); padding: 6px var(--sp-2); }
  .sk-cover  { width: 36px; height: 54px; border-radius: var(--radius-sm); flex-shrink: 0; }
  .sk-meta   { flex: 1; display: flex; flex-direction: column; gap: var(--sp-2); }
  .sk-line   { height: 12px; border-radius: var(--radius-sm); }

  .confirm-step { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--sp-4); padding: var(--sp-4) var(--sp-5); }
  .confirm-row { display: flex; align-items: flex-start; justify-content: center; gap: var(--sp-3); }
  .confirm-manga { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); flex: 1; max-width: 150px; }
  .confirm-cover-wrap { width: 100%; aspect-ratio: 2/3; border-radius: var(--radius-md); overflow: hidden; background: var(--bg-raised); border: 1px solid var(--border-dim); }
  :where(.confirm-cover-wrap) :global(.confirm-cover) { width: 100%; height: 100%; object-fit: cover; }
  .confirm-title  { font-size: var(--text-xs); color: var(--text-secondary); text-align: center; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: var(--leading-snug); }
  .confirm-source { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); text-align: center; }
  .confirm-tag     { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--text-faint); }
  .confirm-tag-new { color: var(--accent-fg); }
  .confirm-arrow-wrap { display: flex; align-items: center; padding-top: 48px; flex-shrink: 0; }

  .confirm-stats { display: flex; flex-direction: column; gap: var(--sp-2); background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-md); padding: var(--sp-3) var(--sp-4); }
  .stat-row   { display: flex; justify-content: space-between; align-items: center; }
  .stat-label { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-muted); letter-spacing: var(--tracking-wide); }
  .stat-val   { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-secondary); letter-spacing: var(--tracking-wide); }
  .stat-good  { color: var(--color-success) !important; }
  .stat-warn  { color: #d97706 !important; }
  .stat-bad   { color: var(--color-error)   !important; }
  .chapter-diff { font-family: var(--font-ui); font-size: var(--text-2xs); color: #d97706; letter-spacing: var(--tracking-wide); margin-left: var(--sp-2); }

  .warn-box { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-2) var(--sp-3); background: rgba(217,119,6,0.08); border: 1px solid rgba(217,119,6,0.25); border-radius: var(--radius-md); font-size: var(--text-xs); color: #d97706; line-height: var(--leading-snug); flex-shrink: 0; }
  .confirm-note    { font-size: var(--text-xs); color: var(--text-faint); line-height: var(--leading-base); }
  .confirm-actions { display: flex; justify-content: flex-end; gap: var(--sp-2); flex-shrink: 0; margin-top: auto; }
  .back-btn { font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 6px 10px; border-radius: var(--radius-md); background: none; color: var(--text-muted); border: 1px solid var(--border-dim); cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .back-btn:hover:not(:disabled) { color: var(--text-secondary); border-color: var(--border-strong); background: var(--bg-raised); }
  .back-btn:disabled { opacity: 0.4; cursor: default; }
  .migrate-btn { display: flex; align-items: center; gap: var(--sp-2); font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 7px 16px; border-radius: var(--radius-md); background: var(--accent-dim); border: 1px solid var(--accent); color: var(--accent-fg); cursor: pointer; transition: background var(--t-base), border-color var(--t-base); }
  .migrate-btn:hover:not(:disabled) { background: var(--accent-muted); border-color: var(--accent-bright); }
  .migrate-btn:disabled { opacity: 0.5; cursor: default; }

  .error { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--text-xs); color: var(--color-error); padding: var(--sp-2) var(--sp-3); background: rgba(180,60,60,0.08); border-radius: var(--radius-md); border: 1px solid rgba(180,60,60,0.2); flex-shrink: 0; }

  @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
</style>
