<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { libraryState, loadLibrary } from "#lib/state/library.svelte.ts";
  import { settingsState } from "#lib/state/settings.svelte.ts";
  import { loadInstalledExtensions } from "#lib/state/installedExtensions.svelte.ts";
  import { toBrowseManga, toSource } from "#lib/components/browse/lib/searchFilter.ts";
  import { filterEnabledSources, filterSourcesByGlobalLanguages, normalizeGlobalSourceLanguageSettings, orderSourcesByGlobalLanguage } from "#lib/components/browse/lib/sourceParticipation.ts";
  import { runKeywordTasks } from "#lib/components/browse/lib/keywordSearchPolicy.ts";
  import { X, CaretLeft, CaretRight, CircleNotch } from "phosphor-svelte";
  import { seriesState }                               from "#lib/state/series.svelte.ts";
  import { coverCandidatesSync, dedupeByImage, resolvedCover } from "#lib/core/cover/coverResolver.ts";
  import { scoreCoverSearchTitle } from "#lib/core/cover/coverSearchRelevance.ts";
  import { bustCover }                              from "#lib/core/cover/coverBust.svelte.ts";
  import { tsunagu }                               from "#lib/server-adapters/tsunagu/index.ts";
  import { addToast }                              from "#lib/state/notifications.svelte.ts";
  import Thumbnail                                 from "#lib/components/shared/manga/Thumbnail.svelte";
  import type { Manga }                            from "#lib/types/index.ts";
  import { t }                                     from "#lib/i18n/index.svelte.ts";

  interface Props {
    manga:          Manga;
    anilistCoverUrl?: string | null;
    sourceCovers?:  { url: string; label: string }[];
    onApplied?:     (url: string | null) => void;
    onClose:        () => void;
  }

  let { manga, anilistCoverUrl = null, sourceCovers = [], onApplied, onClose }: Props = $props();

  onMount(() => { if (!libraryState.items.length) void loadLibrary(); });

  function normUrl(u: string): string {
    try { const x = new URL(u); x.search = ""; return x.href.toLowerCase(); } catch { return u.toLowerCase(); }
  }

  let saving = $state(false);
  let globalSearchQuery = $state(manga.title);
  let globalSearchLoading = $state(false);
  let globalSearchSearched = $state(false);
  let globalSearchError: string | null = $state(null);
  let globalSearchMatches = $state<Array<{ title: string; source: string; url: string; relevance: number; candidateIndex: number }>>([]);
  let globalSearchAbort: AbortController | null = null;
  let globalSearchRun = 0;

  type MangaWithTitle = Manga & { title: string };

  const mangaById = $derived(new Map(libraryState.items.map(m => [m.id, m as MangaWithTitle])));

  const syncCandidates = $derived(
    coverCandidatesSync(manga.id, manga.title, manga.thumbnailUrl, mangaById, manga.hasCoverOverride)
  );

  let baseCandidates = $state<typeof syncCandidates>([]);
  let candidates  = $state<typeof syncCandidates>([]);
  let hashingDone = $state(false);
  let index       = $state(0);

  $effect(() => {
    const snap = syncCandidates;
    candidates  = [];
    hashingDone = false;
    index       = 0;

    dedupeByImage(snap).then(merged => {
      const current = resolvedCover(manga.id, manga.thumbnailUrl);
      for (const s of sourceCovers) {
        if (!merged.some(c => normUrl(c.url) === normUrl(s.url))) {
          merged = [...merged, { mangaId: "__source__", url: s.url, label: s.label, isActive: normUrl(s.url) === normUrl(current) }];
        }
      }
      if (anilistCoverUrl && !merged.some(c => normUrl(c.url) === normUrl(anilistCoverUrl))) {
        merged = [...merged, { mangaId: "__anilist__", url: anilistCoverUrl, label: "AniList", isActive: normUrl(anilistCoverUrl) === normUrl(current) }];
      }
      baseCandidates = merged;
      candidates  = merged;
      index       = Math.max(0, merged.findIndex(c => c.isActive));
      hashingDone = true;
    });
  });

  const current = $derived(candidates[index]);

  function prev() { index = (index - 1 + candidates.length) % candidates.length; }
  function next() { index = (index + 1) % candidates.length; }

  async function confirm() {
    if (!current || saving) return;
    const reset = current.mangaId === manga.id;
    const url   = reset ? null : current.url;

    saving = true;
    try {
      const saved = await tsunagu.setMediaCover(manga.id, url);
      seriesState.setPref(manga.id, "coverUrl", (reset ? undefined : url) as any);
      bustCover(manga.id);
      onApplied?.(saved.thumbnailUrl ?? (url ?? ""));
      onClose();
    } catch (e: any) {
      addToast({ kind: "error", title: t("series.coverPicker.setFailed"), body: e?.message ?? String(e) });
    } finally {
      saving = false;
    }
  }

  let refetching = $state(false);

  async function searchGlobalCovers() {
    const query = globalSearchQuery.trim();
    if (!query || globalSearchLoading) return;

    globalSearchAbort?.abort();
    const controller = new AbortController();
    globalSearchAbort = controller;
    const run = ++globalSearchRun;
    globalSearchLoading = true;
    globalSearchSearched = false;
    globalSearchError = null;
    const previouslySelectedUrl = current?.url ?? null;
    globalSearchMatches = [];
    candidates = [...baseCandidates];
    if (previouslySelectedUrl) {
      const preservedIndex = candidates.findIndex(candidate => normUrl(candidate.url) === normUrl(previouslySelectedUrl));
      if (preservedIndex >= 0) index = preservedIndex;
    }

    try {
      const extensions = await loadInstalledExtensions();
      if (controller.signal.aborted || run !== globalSearchRun) return;

      const languageSettings = normalizeGlobalSourceLanguageSettings(
        settingsState.settings.enabledExtensionLangs,
        settingsState.settings.extensionLanguageOrder,
      );
      const contentType = manga.contentType ?? "MANGA";
      const sourcePool = orderSourcesByGlobalLanguage(
        filterEnabledSources(
          filterSourcesByGlobalLanguages(
            extensions
              .filter(extension => extension.installed && extension.contentType === contentType)
              .map(toSource),
            languageSettings.enabledExtensionLangs,
          ),
          settingsState.settings.disabledSearchSourceIds ?? [],
        ),
        languageSettings.extensionLanguageOrder,
      );

      const seenUrls = new Set(baseCandidates.map(candidate => normUrl(candidate.url)));
      await runKeywordTasks(sourcePool, async source => {
        if (controller.signal.aborted || run !== globalSearchRun) return;
        try {
          const response = await tsunagu.search(source.id, query, 1, undefined, controller.signal);
          if (controller.signal.aborted || run !== globalSearchRun) return;

          const found = response.results
            .map(result => {
              const item = toBrowseManga(result, source.id, source.id, source.contentType);
              const url = item.thumbnailUrl || item.metadata?.coverUrl || "";
              const relevance = scoreCoverSearchTitle(query, item.title);
              return url && relevance > 0
                ? { title: item.title, source: source.displayName, url, relevance }
                : null;
            })
            .filter((item): item is { title: string; source: string; url: string; relevance: number } => item !== null);

          const additions = found
            .filter(item => {
              const key = normUrl(item.url);
              if (seenUrls.has(key)) return false;
              seenUrls.add(key);
              return true;
            })
            .sort((a, b) =>
              b.relevance - a.relevance ||
              a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) ||
              a.source.localeCompare(b.source, undefined, { sensitivity: "base" }),
            );
          if (!additions.length) return;

          const selectedUrl = current?.url ?? null;
          const orderedMatches = [...globalSearchMatches, ...additions].sort((a, b) =>
            b.relevance - a.relevance ||
            a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) ||
            a.source.localeCompare(b.source, undefined, { sensitivity: "base" }),
          );

          globalSearchMatches = orderedMatches.map((item, matchIndex) => ({
            ...item,
            candidateIndex: baseCandidates.length + matchIndex,
          }));
          candidates = [
            ...baseCandidates,
            ...globalSearchMatches.map(item => ({
              mangaId: "__global_search__",
              url: item.url,
              label: `${item.title} · ${item.source}`,
              isActive: false,
            })),
          ];

          if (selectedUrl) {
            const preservedIndex = candidates.findIndex(candidate => normUrl(candidate.url) === normUrl(selectedUrl));
            if (preservedIndex >= 0) index = preservedIndex;
          }
        } catch (cause: any) {
          if (!controller.signal.aborted && run === globalSearchRun && !globalSearchError) {
            globalSearchError = cause?.message ?? String(cause);
          }
        }
      }, controller.signal, 4);

      if (!controller.signal.aborted && run === globalSearchRun) {
        globalSearchSearched = true;
        if (!globalSearchMatches.length && globalSearchError) {
          globalSearchError = t("series.coverPicker.globalSearchError");
        }
      }
    } catch (cause: any) {
      if (!controller.signal.aborted && run === globalSearchRun) {
        globalSearchError = cause?.message ?? String(cause);
      }
    } finally {
      if (run === globalSearchRun) globalSearchLoading = false;
    }
  }

  onDestroy(() => {
    globalSearchAbort?.abort();
    globalSearchRun++;
  });

  async function refetchFromSource() {
    if (refetching) return;
    refetching = true;
    try {
      // Clear both override layers before asking the source for its current cover.
      const cleared = await tsunagu.setMediaCover(manga.id, null);
      seriesState.setPref(manga.id, "coverUrl", undefined as any);
      bustCover(manga.id);
      onApplied?.(cleared.thumbnailUrl ?? "");

      const refreshed = await tsunagu.refetchMediaCover(manga.id);
      bustCover(manga.id);
      addToast({ kind: "success", title: t("series.coverPicker.refetched") });
      onApplied?.(refreshed.thumbnailUrl ?? cleared.thumbnailUrl ?? "");
      onClose();
    } catch (e: any) {
      addToast({ kind: "error", title: t("series.coverPicker.refetchFailed"), body: e?.message ?? String(e) });
    } finally {
      refetching = false;
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "ArrowLeft")  { e.preventDefault(); prev(); }
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    if (e.key === "Enter")      { e.preventDefault(); confirm(); }
    if (e.key === "Escape")     onClose();
  }
</script>

<div
  class="backdrop"
  role="button"
  tabindex="-1"
  aria-label={t("series.coverPicker.closeLabel")}
  onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}
  onkeydown={(e) => e.key === "Escape" && onClose()}
>
  <div class="modal" role="dialog" aria-label={t("series.coverPicker.dialogLabel")} tabindex="-1" onkeydown={onKeydown}>
    <div class="header">
      <span class="title">{t("series.header.coverImage")}</span>
      <button class="close-btn" onclick={onClose}><X size={14} weight="light" /></button>
    </div>

    {#if !hashingDone}
      <div class="loading">
        <CircleNotch size={24} weight="light" class="anim-spin" style="color:var(--text-faint)" />
      </div>
    {:else}
      <div class="stage">
        <button class="arrow" onclick={prev} disabled={candidates.length <= 1} aria-label={t("series.coverPicker.previous")}>
          <CaretLeft size={18} weight="bold" />
        </button>

        <div class="cover-wrap">
          {#if current}
            <Thumbnail src={current.url} alt="" class="cover-img" contentType={manga.contentType} />
          {/if}
        </div>

        <button class="arrow" onclick={next} disabled={candidates.length <= 1} aria-label={t("common.next")}>
          <CaretRight size={18} weight="bold" />
        </button>
      </div>

      {#if candidates.length > 1}
        <div class="filmstrip">
          {#each candidates as c, i (c.url)}
            <button
              class="film-thumb"
              class:film-active={i === index}
              onclick={() => index = i}
              aria-label={t("series.coverPicker.coverN", { n: i + 1 })}
            >
              <Thumbnail src={c.url} alt="" class="film-img" contentType={manga.contentType} />
            </button>
          {/each}
        </div>
      {/if}
    {/if}

    <section class="global-cover-search">
      <div class="global-cover-search-head">
        <strong>{t("series.coverPicker.globalSearchTitle")}</strong>
        <span>{t("series.coverPicker.globalSearchHint")}</span>
      </div>
      <div class="global-cover-search-form">
        <input
          bind:value={globalSearchQuery}
          placeholder={t("series.coverPicker.globalSearchPlaceholder")}
          aria-label={t("series.coverPicker.globalSearchPlaceholder")}
          disabled={globalSearchLoading}
          onkeydown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              void searchGlobalCovers();
            }
          }}
        />
        <button type="button" onclick={() => void searchGlobalCovers()} disabled={globalSearchLoading || !globalSearchQuery.trim()}>
          {#if globalSearchLoading}<CircleNotch size={13} class="anim-spin" />{:else}{t("common.search")}{/if}
        </button>
      </div>
      {#if globalSearchLoading}
        <p class="global-cover-search-state"><CircleNotch size={13} class="anim-spin" />{t("series.coverPicker.globalSearchSearching")}</p>
      {:else if globalSearchError}
        <p class="global-cover-search-error">{globalSearchError}</p>
      {:else if globalSearchSearched && globalSearchMatches.length === 0}
        <p class="global-cover-search-state">{t("series.coverPicker.globalSearchNoResults")}</p>
      {/if}
      {#if globalSearchMatches.length > 0}
        <div class="global-cover-search-results">
          {#each globalSearchMatches as match (match.url)}
            <button
              type="button"
              class:global-cover-result-active={index === match.candidateIndex}
              onclick={() => index = match.candidateIndex}
              title={match.title}
            >
              <Thumbnail src={match.url} alt="" class="global-cover-result-img" contentType={manga.contentType} />
              <span><strong>{match.title}</strong><small>{match.source}</small></span>
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <div class="footer">
      <button class="refetch-btn" onclick={refetchFromSource} disabled={refetching || saving} title={t("series.coverPicker.refetchHint")}>
          {refetching ? t("series.coverPicker.refetching") : t("series.coverPicker.refetch")}
        </button>
      <button class="confirm-btn" onclick={confirm} disabled={saving || !current}>
        {saving ? t("series.coverPicker.saving") : current && current.mangaId === manga.id ? t("series.coverPicker.resetToSource") : t("series.coverPicker.useThis")}
      </button>
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.72);
    z-index: var(--z-modal);
    display: flex; align-items: center; justify-content: center;
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
    animation: fadeIn 0.1s ease both;
  }
  .modal {
    width: min(380px, calc(100vw - 48px));
    display: flex; flex-direction: column;
    background: var(--bg-surface);
    border: 1px solid var(--border-base); border-radius: var(--radius-xl);
    overflow: hidden;
    box-shadow: 0 24px 64px rgba(0,0,0,0.6);
    animation: scaleIn 0.14s ease both;
    outline: none;
  }
  .header {
    display: flex; align-items: center; justify-content: space-between;
    padding: var(--sp-4) var(--sp-5);
    border-bottom: 1px solid var(--border-dim);
    flex-shrink: 0; gap: var(--sp-2);
  }
  .title {
    font-size: var(--text-sm); font-weight: var(--weight-medium);
    color: var(--text-secondary); flex: 1;
  }
  .close-btn {
    display: flex; align-items: center; justify-content: center;
    width: 26px; height: 26px; border-radius: var(--radius-sm);
    color: var(--text-faint); background: none; border: none; cursor: pointer;
    transition: color var(--t-base), background var(--t-base);
  }
  .close-btn:hover { color: var(--text-muted); background: var(--bg-raised); }
  .stage {
    display: flex; align-items: center; justify-content: center;
    gap: var(--sp-3);
    padding: var(--sp-5) var(--sp-4) var(--sp-4);
  }
  .cover-wrap {
    flex: 1; max-width: 200px; aspect-ratio: 2/3;
    border-radius: var(--radius-md); overflow: hidden;
    border: 1px solid var(--border-dim);
    background: var(--bg-raised);
    box-shadow: 0 8px 32px rgba(0,0,0,0.5);
  }
  :where(.cover-wrap) :global(.cover-img) { width: 100%; height: 100%; object-fit: cover; display: block; }
  .arrow {
    display: flex; align-items: center; justify-content: center;
    width: 36px; height: 36px; flex-shrink: 0;
    border-radius: var(--radius-full);
    border: 1px solid var(--border-dim);
    background: var(--bg-raised);
    color: var(--text-muted);
    cursor: pointer;
    transition: color var(--t-base), border-color var(--t-base), background var(--t-base);
  }
  .arrow:hover:not(:disabled) { color: var(--text-primary); border-color: var(--border-strong); background: var(--bg-overlay); }
  .arrow:disabled { opacity: 0.2; cursor: default; }
  .filmstrip {
    display: flex; gap: var(--sp-2); align-items: center; justify-content: center;
    padding: 0 var(--sp-4) var(--sp-4);
    overflow-x: auto; scrollbar-width: none;
  }
  .filmstrip::-webkit-scrollbar { display: none; }
  .film-thumb {
    flex-shrink: 0; width: 44px; aspect-ratio: 2/3;
    border-radius: var(--radius-sm); overflow: hidden;
    border: 2px solid transparent;
    background: var(--bg-raised);
    cursor: pointer; padding: 0;
    opacity: 0.5;
    transition: border-color var(--t-base), opacity var(--t-base);
  }
  .film-thumb:hover { opacity: 0.8; }
  .film-active { border-color: var(--accent); opacity: 1; }
  :where(.film-thumb) :global(.film-img) { width: 100%; height: 100%; object-fit: cover; display: block; }
  .global-cover-search { margin: 0 var(--sp-4) var(--sp-3); padding: var(--sp-3); border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); display: flex; flex-direction: column; gap: var(--sp-2); min-height: 0; }
  .global-cover-search-head { display: flex; flex-direction: column; gap: 2px; }
  .global-cover-search-head strong { color: var(--text-secondary); font-size: var(--text-xs); font-weight: var(--weight-semibold); }
  .global-cover-search-head span { color: var(--text-faint); font-size: var(--text-2xs); }
  .global-cover-search-form { display: flex; gap: var(--sp-2); }
  .global-cover-search-form input { flex: 1; min-width: 0; padding: 7px 9px; border: 1px solid var(--border-base); border-radius: var(--radius-sm); background: var(--bg-overlay); color: var(--text-primary); font: inherit; font-size: var(--text-xs); }
  .global-cover-search-form button { display: flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 10px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-base); color: var(--text-secondary); font: inherit; font-size: var(--text-xs); cursor: pointer; }
  .global-cover-search-form button:disabled { opacity: .45; cursor: default; }
  .global-cover-search-state,.global-cover-search-error { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--text-faint); font-size: var(--text-2xs); }
  .global-cover-search-error { color: var(--color-error); overflow-wrap: anywhere; }
  .global-cover-search-results { display: flex; flex-direction: column; gap: 4px; max-height: 150px; overflow-y: auto; }
  .global-cover-search-results button { display: flex; align-items: center; gap: var(--sp-2); padding: 4px; border: 1px solid transparent; border-radius: var(--radius-sm); background: transparent; color: var(--text-secondary); text-align: left; cursor: pointer; }
  .global-cover-search-results button:hover,.global-cover-search-results .global-cover-result-active { border-color: var(--accent-dim); background: var(--accent-muted); }
  .global-cover-search-results button span { display: flex; flex-direction: column; min-width: 0; gap: 2px; }
  .global-cover-search-results button strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--text-xs); font-weight: var(--weight-medium); }
  .global-cover-search-results button small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-faint); font-size: var(--text-2xs); }
  :where(.global-cover-search-results) :global(.global-cover-result-img) { width: 28px; height: 40px; flex: 0 0 auto; object-fit: cover; border-radius: 3px; }
  .footer { padding: 0 var(--sp-4) var(--sp-4); flex-shrink: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
  .refetch-btn {
    width: 100%; padding: 9px;
    border-radius: var(--radius-md);
    background: transparent; border: 1px solid var(--border-base);
    color: var(--text-secondary);
    font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide);
    cursor: pointer;
    transition: opacity var(--t-base), background var(--t-base);
  }
  .refetch-btn:hover:not(:disabled) { background: var(--bg-raised); }
  .refetch-btn:disabled { opacity: 0.5; cursor: default; }
  .confirm-btn {
    width: 100%; padding: 9px;
    border-radius: var(--radius-md);
    background: var(--accent); border: 1px solid var(--accent);
    color: var(--accent-contrast, #fff);
    font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide);
    cursor: pointer;
    transition: opacity var(--t-base);
  }
  .confirm-btn:hover:not(:disabled) { opacity: 0.88; }
  .confirm-btn:disabled { opacity: 0.5; cursor: default; }
  .loading { display: flex; align-items: center; justify-content: center; padding: var(--sp-10) 0; }
  @keyframes fadeIn  { from { opacity: 0 }                         to { opacity: 1 } }
  @keyframes scaleIn { from { opacity: 0; transform: scale(0.97) } to { opacity: 1; transform: scale(1) } }
</style>
