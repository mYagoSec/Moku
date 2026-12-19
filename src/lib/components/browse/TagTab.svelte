<script lang="ts">
  import { isInLibrary } from "#lib/state/library.svelte.ts";
  import { onDestroy, untrack }  from "svelte";
  import { tsunagu }             from "#lib/server-adapters/tsunagu/index.ts";
  import { settingsState }       from "#lib/state/settings.svelte.ts";
  import { dedupeMangaById, dedupeMangaByTitle, normalizeTitle } from "#lib/core/titles.ts";
  import { runConcurrent, filterSourceCache, buildGenreFilterInputs, buildTagSearchPlans, isNativeTagFilterAuthoritative, matchesTagMode, matchesStatus, needsTagSearchDetails, matchesTagSearchResult, takeFairSourceTasks, COMMON_GENRES, MANGA_STATUSES, toBrowseManga, type TagMode, type CachedManga, coverFirst } from "#lib/components/browse/lib/searchFilter.ts";
  import { resolvedCover } from "#lib/core/cover/coverResolver.ts";
  import Thumbnail               from "#lib/components/shared/manga/Thumbnail.svelte";
  import type { Manga, Source }  from "#lib/types/index.ts";
  import type { FilterNode }     from "#lib/server-adapters/types.ts";
  import { loadCachedFilterOptions } from "#lib/components/browse/lib/filterOptionsCache.ts";
  import { t }                   from "#lib/i18n/index.svelte.ts";
  import { readTagSearchSnapshot, saveTagSearchSnapshot, clearTagSearchSnapshot } from "#lib/components/browse/lib/searchTabSessions.ts";

  interface Props {
    allSources:           Source[];
    sourceCache:          Map<string, CachedManga>;
    sourceCacheReady:     boolean;
    sourceCacheLoading:   boolean;
    sourceCacheEnriching: boolean;
    sourceCacheEnrichErrorCount: number;
    sourceCacheEnrichRemaining: number;
    sourceCacheRevision: number;
    onRetryGenreEnrichment: () => void;
    onSearchActivity:     (active: boolean) => void;
    onPreview:            (m: Manga) => void;
  }
  let {
    allSources, sourceCache,
    sourceCacheReady, sourceCacheLoading, sourceCacheEnriching,
    sourceCacheEnrichErrorCount, sourceCacheEnrichRemaining, sourceCacheRevision, onRetryGenreEnrichment,
    onSearchActivity, onPreview,
  }: Props = $props();

  const SEARCH_LIMIT   = 300;
  const PAGES_PER_PASS  = 2;

  const restoredTagSearch = readTagSearchSnapshot();
  let restoringTagSearch = restoredTagSearch !== null;
  let tag_activeTags:     string[] = $state(restoredTagSearch?.activeTags ?? []);
  let tag_activeStatuses: string[] = $state(restoredTagSearch?.activeStatuses ?? []);
  let tag_tagMode:        TagMode  = $state(restoredTagSearch?.mode ?? "AND");
  let tag_tagFilter                = $state(restoredTagSearch?.tagFilter ?? "");
  let tag_gridEl: HTMLDivElement | undefined = $state();
  let tag_sidebarEl: HTMLDivElement | undefined = $state();
  let tag_restoreGridScrollTop = $state<number | null>(restoredTagSearch?.resultScrollTop ?? null);
  let tag_restoreSidebarScrollTop = $state<number | null>(restoredTagSearch?.sidebarScrollTop ?? null);

  const tag_filteredGenres   = $derived.by(() => {
    const q = tag_tagFilter.trim().toLowerCase();
    return q ? COMMON_GENRES.filter((g) => g.toLowerCase().includes(q)) : [...COMMON_GENRES];
  });
  const tag_hasActiveFilters = $derived(tag_activeTags.length > 0 || tag_activeStatuses.length > 0);

  let tag_fanOut:      Manga[] = $state(restoredTagSearch?.results ?? []);
  let tag_loading              = $state(false);
  let tag_loadingMore          = $state(false);
  let tag_page                 = $state(restoredTagSearch?.page ?? 1);
  let tag_hasMore              = $state(restoredTagSearch?.hasMore ?? false);
  let tag_abort: AbortController | null = null;
  let tag_filterSourceErrors: string[] = $state(restoredTagSearch?.sourceErrors ?? []);
  let tag_metadataFailures = $state(restoredTagSearch?.metadataFailures ?? 0);
  let tag_unverifiedResults = $state(restoredTagSearch?.unverifiedResults ?? 0);

  // Cached outside this component so switching tabs does not refetch source filter trees.
  async function getFilterNodes(sourceId: string) {
    return loadCachedFilterOptions(sourceId, () => tsunagu.filterOptions(sourceId));
  }

  $effect(() => {
    const _tags = tag_activeTags;
    const _mode = tag_tagMode;
    const _statuses = tag_activeStatuses;
    const sourcesReady = allSources.length > 0;
    if (!sourcesReady) return;
    if (restoringTagSearch) {
      restoringTagSearch = false;
      if (restoredTagSearch?.searchPending) {
        const resumePage = restoredTagSearch.loadingMore ? restoredTagSearch.page : 1;
        untrack(() => void runTagSearch(_tags, _mode, _statuses, resumePage, restoredTagSearch.loadingMore));
      }
      return;
    }
    untrack(() => runTagSearch(_tags, _mode, _statuses, 1, false));
  });

  $effect(() => {
    const element = tag_gridEl;
    const target = tag_restoreGridScrollTop;
    void tag_totalVisible;
    void sourceCacheRevision;
    if (target === null || !element || !sourceCacheReady || sourceCacheLoading || tag_loading || tag_loadingMore) return;
    const frame = requestAnimationFrame(() => {
      if (tag_gridEl !== element || tag_restoreGridScrollTop !== target) return;
      element.scrollTop = Math.min(target, Math.max(0, element.scrollHeight - element.clientHeight));
      tag_restoreGridScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    const element = tag_sidebarEl;
    const target = tag_restoreSidebarScrollTop;
    if (target === null || !element) return;
    const frame = requestAnimationFrame(() => {
      if (tag_sidebarEl !== element || tag_restoreSidebarScrollTop !== target) return;
      element.scrollTop = Math.min(target, Math.max(0, element.scrollHeight - element.clientHeight));
      tag_restoreSidebarScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  async function runTagSearch(tags: string[], mode: TagMode, statuses: string[], startPage: number, append: boolean) {
    tag_abort?.abort();
    if (tags.length === 0 && statuses.length === 0) {
      tag_fanOut = []; tag_loading = false; tag_hasMore = false; tag_page = 1;
      tag_filterSourceErrors = [];
      tag_metadataFailures = 0;
      tag_unverifiedResults = 0;
      return;
    }
    const ctrl = new AbortController();
    tag_abort = ctrl;
    if (append) tag_loadingMore = true;
    else {
      tag_fanOut = [];
      tag_loading = true;
      tag_page = 1;
      tag_filterSourceErrors = [];
      tag_metadataFailures = 0;
      tag_unverifiedResults = 0;
    }

    onSearchActivity(true);
    try {
    const srcs = allSources;
    const seenIds    = new Set(tag_fanOut.map((m) => m.id));
    const seenTitles = new Set(tag_fanOut.map((m) => normalizeTitle(m.title)).filter(Boolean));
    let anySourceHasMore = false;
    const failedSources: string[] = [];
    const detailQueues = new Map<string, Map<string, {
      manga: Manga;
      validationPlans: Array<{ tags: string[]; validateTags: boolean }>;
      planKeys: Set<string>;
    }>>();
    let metadataFailures = 0;
    let unverifiedResults = 0;

    const appendUnique = (incoming: Manga[]) => {
      const toAdd: Manga[] = [];
      for (const manga of incoming) {
        if (seenIds.has(manga.id)) continue;
        const key = normalizeTitle(manga.title);
        if (key && seenTitles.has(key)) continue;
        seenIds.add(manga.id);
        if (key) seenTitles.add(key);
        toAdd.push(manga);
      }
      if (toAdd.length) tag_fanOut = [...tag_fanOut, ...toAdd].slice(0, SEARCH_LIMIT);
    };

    await runConcurrent(srcs, async (src) => {
      const sourceDetailQueue = new Map<string, {
        manga: Manga;
        validationPlans: Array<{ tags: string[]; validateTags: boolean }>;
        planKeys: Set<string>;
      }>();
      detailQueues.set(src.id, sourceDetailQueue);
      let nodes: FilterNode[] | null = null;
      if (tags.length > 0) {
        try {
          nodes = await getFilterNodes(src.id);
        } catch {
          if (ctrl.signal.aborted) return;
          // Some extensions do not expose a usable native filter tree. Keep the
          // source in the search and fall back to its text-search endpoint below.
          nodes = null;
        }
      }
      if (ctrl.signal.aborted) return;
      const searchPlans = buildTagSearchPlans(tags, mode);
      const activePlanIndexes = new Set(searchPlans.map((_, index) => index));
      let sourceHasMore = false;

      for (let p = startPage; p < startPage + PAGES_PER_PASS; p++) {
        if (ctrl.signal.aborted) return;

        for (const [planIndex, plan] of searchPlans.entries()) {
          if (ctrl.signal.aborted) return;
          if (!activePlanIndexes.has(planIndex)) continue;
          const built = plan.queryTag && nodes
            ? buildGenreFilterInputs(nodes, [plan.queryTag])
            : { inputs: [], matched: 0 };

          let result;
          try {
            if (plan.queryTag && built.matched > 0) {
              result = await tsunagu.search(src.id, "", p, built.inputs, ctrl.signal);
            } else if (plan.queryTag) {
              result = await tsunagu.search(src.id, plan.queryTag, p, undefined, ctrl.signal);
            } else {
              result = await tsunagu.popularManga(src.id, p, ctrl.signal);
            }
          } catch {
            if (!ctrl.signal.aborted) failedSources.push(src.displayName);
            activePlanIndexes.delete(planIndex);
            continue;
          }
          if (!result || ctrl.signal.aborted) return;
          if (!result.hasNextPage) activePlanIndexes.delete(planIndex);

          const nativeFilterUsed = built.matched > 0;
          const nativeTagFilterAuthoritative = !plan.queryTag
            || isNativeTagFilterAuthoritative(plan, built.matched, mode);
          const validateTags = !!plan.queryTag && !nativeTagFilterAuthoritative;
          // When the native filter guarantees the first AND tag, only the remaining
          // tags need local metadata verification.
          const validationTags = nativeFilterUsed && mode === "AND"
            ? plan.validationTags.slice(1)
            : plan.validationTags;
          const rawCandidates = result.results
            .map((r) => toBrowseManga(r, src.id, undefined, src.contentType));
          const candidates = rawCandidates.filter((m) =>
            matchesTagSearchResult(m, validationTags, mode, validateTags, statuses)
          );
          const needingDetails = rawCandidates.filter((m) =>
            needsTagSearchDetails(m, validationTags, mode, validateTags, statuses)
          );
          for (const manga of needingDetails) {
            if (!manga.sourceEntryId) {
              unverifiedResults++;
              continue;
            }
            const pending = sourceDetailQueue.get(manga.id) ?? {
              manga,
              validationPlans: [],
              planKeys: new Set<string>(),
            };
            const planKey = `${validateTags ? "tags" : "status"}:${validationTags.map((value) => value.toLowerCase()).join("|")}`;
            if (!pending.planKeys.has(planKey)) {
              pending.planKeys.add(planKey);
              pending.validationPlans.push({ tags: validationTags, validateTags });
            }
            sourceDetailQueue.set(manga.id, pending);
          }

          appendUnique(candidates);
          if (tag_fanOut.length >= SEARCH_LIMIT) break;
        }

        sourceHasMore = activePlanIndexes.size > 0;
        if (!sourceHasMore || tag_fanOut.length >= SEARCH_LIMIT) break;
      }

      if (sourceHasMore) anySourceHasMore = true;
    }, ctrl.signal);

    if (ctrl.signal.aborted) return;

    const fairDetailTasks = takeFairSourceTasks(
      srcs.map((source) => ({
        sourceId: source.id,
        tasks: [...(detailQueues.get(source.id)?.values() ?? [])],
      })),
      80,
    );
    const selectedDetailIds = new Set(
      fairDetailTasks.map(({ sourceId, task }) => `${sourceId}:${task.manga.id}`)
    );
    for (const [sourceId, queue] of detailQueues) {
      for (const pending of queue.values()) {
        if (!selectedDetailIds.has(`${sourceId}:${pending.manga.id}`)) unverifiedResults++;
      }
    }

    await runConcurrent(fairDetailTasks, async ({ sourceId, task }) => {
      if (ctrl.signal.aborted) return;
      const sourceEntryId = task.manga.sourceEntryId;
      if (!sourceEntryId) {
        unverifiedResults++;
        return;
      }
      try {
        const info = await tsunagu.mangaInfo(sourceId, sourceEntryId, false);
        if (ctrl.signal.aborted) return;
        const genres = (info.genres ?? []).map((genre) => genre.trim()).filter(Boolean);
        const status = task.manga.status && task.manga.status !== "UNKNOWN"
          ? task.manga.status
          : info.status ?? "UNKNOWN";
        const hydrated: Manga = {
          ...task.manga,
          genre: genres.length ? genres : (task.manga.genre ?? []),
          status,
        };
        const tagsUnverified = task.validationPlans.some((plan) =>
          plan.validateTags && !(hydrated.genre ?? []).length
        );
        const statusUnverified = statuses.length > 0
          && !statuses.includes("UNKNOWN")
          && (!task.manga.status || task.manga.status === "UNKNOWN")
          && (!info.status || info.status === "UNKNOWN");
        if (tagsUnverified || statusUnverified) {
          unverifiedResults++;
          return;
        }
        const matched = task.validationPlans.some((plan) =>
          matchesTagSearchResult(hydrated, plan.tags, mode, plan.validateTags, statuses)
        );
        if (matched) appendUnique([hydrated]);
      } catch (error: any) {
        if (!ctrl.signal.aborted && error?.name !== "AbortError") metadataFailures++;
      }
    }, ctrl.signal);

    if (ctrl.signal.aborted) return;
    tag_filterSourceErrors = [...new Set(failedSources)];
    tag_metadataFailures = metadataFailures;
    tag_unverifiedResults = unverifiedResults;
    tag_hasMore = anySourceHasMore && tag_fanOut.length < SEARCH_LIMIT;
    tag_loading = false;
    tag_loadingMore = false;
    } finally {
      onSearchActivity(false);
    }
  }

  function tagLoadMore() {
    if (tag_loading || tag_loadingMore || !tag_hasMore) return;
    tag_page += PAGES_PER_PASS;
    runTagSearch(tag_activeTags, tag_tagMode, tag_activeStatuses, tag_page, true);
  }

  const tag_cacheFiltered = $derived.by(() => {
    void sourceCacheRevision;
    if (!tag_hasActiveFilters) return [] as CachedManga[];
    return filterSourceCache(sourceCache, tag_activeTags, tag_tagMode, tag_activeStatuses, settingsState.settings);
  });

  const tag_fanOutIds = $derived(new Set(tag_fanOut.map((m) => m.id)));

  const tag_mergedResults = $derived.by(() => {
    const cacheMapped: Manga[] = tag_cacheFiltered
      .filter((m) => !tag_fanOutIds.has(m.id))
      .map((m) => ({ id: m.id, title: m.title, thumbnailUrl: m.thumbnailUrl, inLibrary: m.inLibrary, genre: m.genre, status: m.status } as Manga));
    return coverFirst(dedupeMangaByTitle(
      dedupeMangaById([...tag_fanOut, ...cacheMapped]),
      settingsState.settings.mangaLinks,
    ));
  });

  const tag_totalVisible = $derived(tag_mergedResults.length);

  function tagToggleTag(tag: string) {
    tag_activeTags = tag_activeTags.includes(tag)
      ? tag_activeTags.filter((x) => x !== tag)
      : [...tag_activeTags, tag];
  }

  function tagToggleStatus(status: string) {
    tag_activeStatuses = tag_activeStatuses.includes(status)
      ? tag_activeStatuses.filter((s) => s !== status)
      : [...tag_activeStatuses, status];
  }

  function statusLabel(status: string): string {
    const key = MANGA_STATUSES.find((s) => s.value === status)?.label;
    return key ? t(key) : status;
  }

  function modeLabel(mode: TagMode): string {
    return mode === "AND" ? t("browse.tag.modeAnd") : t("browse.tag.modeOr");
  }

  onDestroy(() => {
    if (tag_hasActiveFilters) {
      saveTagSearchSnapshot({
        activeTags: tag_activeTags,
        activeStatuses: tag_activeStatuses,
        mode: tag_tagMode,
        tagFilter: tag_tagFilter,
        results: tag_fanOut,
        page: tag_page,
        hasMore: tag_hasMore,
        sourceErrors: tag_filterSourceErrors,
        metadataFailures: tag_metadataFailures,
        unverifiedResults: tag_unverifiedResults,
        searchPending: tag_loading,
        loadingMore: tag_loadingMore,
        resultScrollTop: tag_gridEl?.scrollTop ?? tag_restoreGridScrollTop ?? 0,
        sidebarScrollTop: tag_sidebarEl?.scrollTop ?? tag_restoreSidebarScrollTop ?? 0,
      });
    } else {
      clearTagSearchSnapshot();
    }
    tag_abort?.abort();
  });
</script>

<div class="splitRoot">

  <div class="splitSidebar">
    <div class="splitSearchWrap">
      <svg width="12" height="12" viewBox="0 0 256 256" fill="currentColor" class="splitSearchIcon" aria-hidden="true">
        <path d="M229.66,218.34l-50.07-50.07a88,88,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.31ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/>
      </svg>
      <input bind:value={tag_tagFilter} class="splitSearchInput" placeholder={t("browse.tag.filterPlaceholder")} />
      {#if tag_tagFilter}
        <button class="splitSearchClear" title={t("common.clear")} onclick={() => (tag_tagFilter = "")}>×</button>
      {/if}
    </div>
    <div class="splitList" bind:this={tag_sidebarEl}>
      <div class="splitSectionLabel">{t("browse.tag.status")}</div>
      {#each MANGA_STATUSES as { value, label } (value)}
        <button class="splitItem" class:splitItemActive={tag_activeStatuses.includes(value)} onclick={() => tagToggleStatus(value)}>
          <span class="splitItemLabel">{t(label)}</span>
          {#if tag_activeStatuses.includes(value)}<span class="tagCheckMark">✓</span>{/if}
        </button>
      {/each}
      <div class="splitSectionLabel splitSectionLabelSpaced">{t("browse.tag.genre")}</div>
      {#each tag_filteredGenres as tag (tag)}
        <button class="splitItem" class:splitItemActive={tag_activeTags.includes(tag)} onclick={() => tagToggleTag(tag)}>
          <span class="splitItemLabel">{tag}</span>
          {#if tag_activeTags.includes(tag)}<span class="tagCheckMark">✓</span>{/if}
        </button>
      {/each}
      {#if tag_filteredGenres.length === 0}
        <p class="splitEmpty">{t("browse.tag.noMatchingGenres")}</p>
      {/if}
    </div>
  </div>

  <div class="splitContent">
    {#if !tag_hasActiveFilters}
      <div class="empty">
        <svg width="32" height="32" viewBox="0 0 256 256" fill="currentColor" class="emptyIcon" aria-hidden="true">
          <path d="M224,104H200l8-48a8,8,0,0,0-15.79-2.67L183.79,104H136l8-48a8,8,0,0,0-15.79-2.67L119.79,104H72a8,8,0,0,0,0,16h45.33L105.6,200H56a8,8,0,0,0,0,16H103l-8,48a8,8,0,0,0,15.79,2.67L119.21,216H168l-8,48a8,8,0,0,0,15.79,2.67L184.21,216H232a8,8,0,0,0,0-16H186.67l11.73-80H224a8,8,0,0,0,0-16Zm-69.33,96H101.6L113.33,120h53.07Z"/>
        </svg>
        <p class="emptyText">{t("browse.tag.emptyTitle")}</p>
        <p class="emptyHint">{t("browse.tag.emptyHint")}</p>
      </div>
    {:else}

      {#if sourceCacheEnrichErrorCount > 0 || sourceCacheEnrichRemaining > 0 || tag_filterSourceErrors.length > 0 || tag_metadataFailures > 0 || tag_unverifiedResults > 0}
        <div class="tagDataWarning">
          {#if sourceCacheEnrichErrorCount > 0}
            <span>{t("browse.tag.metadataErrors", { count: sourceCacheEnrichErrorCount })}</span>
          {/if}
          {#if sourceCacheEnrichRemaining > 0}
            <span>{t("browse.tag.metadataPending", { count: sourceCacheEnrichRemaining })}</span>
            <button disabled={sourceCacheEnriching} onclick={onRetryGenreEnrichment}>
              {sourceCacheEnrichErrorCount > 0 ? t("browse.tag.retryMetadata") : t("browse.tag.loadMoreMetadata")}
            </button>
          {/if}
          {#if tag_filterSourceErrors.length > 0}
            <span>{t("browse.tag.filterSourceErrors", { count: tag_filterSourceErrors.length })}</span>
            <button onclick={() => runTagSearch(tag_activeTags, tag_tagMode, tag_activeStatuses, 1, false)}>{t("browse.tag.retrySources")}</button>
          {/if}
          {#if tag_metadataFailures > 0}
            <span>{t("browse.tag.detailErrors", { count: tag_metadataFailures })}</span>
          {/if}
          {#if tag_unverifiedResults > 0}
            <span>{t("browse.tag.unverified", { count: tag_unverifiedResults })}</span>
          {/if}
        </div>
      {/if}

      <div class="tagActiveBar">
        <div class="tagPillRow">
          {#each tag_activeStatuses as status (status)}
            <span class="tagPill tagPillStatus">
              {statusLabel(status)}
              <button class="tagPillRemove" title={t("browse.tag.removeFilter", { name: status })} onclick={() => tagToggleStatus(status)}>×</button>
            </span>
          {/each}
          {#each tag_activeTags as tag (tag)}
            <span class="tagPill">
              {tag}
              <button class="tagPillRemove" title={t("browse.tag.removeFilter", { name: tag })} onclick={() => tagToggleTag(tag)}>×</button>
            </span>
          {/each}
        </div>
        <div class="tagBarRight">
          {#if tag_activeTags.length > 1}
            <div class="tagModeToggle">
              <button class="tagModeBtn" class:tagModeBtnActive={tag_tagMode === "AND"} title={t("browse.tag.matchAll")} onclick={() => (tag_tagMode = "AND")}>{t("browse.tag.modeAnd")}</button>
              <button class="tagModeBtn" class:tagModeBtnActive={tag_tagMode === "OR"}  title={t("browse.tag.matchAny")}  onclick={() => (tag_tagMode = "OR")}>{t("browse.tag.modeOr")}</button>
            </div>
          {/if}
          <button class="tagClearAll" onclick={() => { tag_activeTags = []; tag_activeStatuses = []; }}>{t("browse.tag.clearAll")}</button>
        </div>
      </div>

      <div class="splitContentHeader">
        <span class="splitContentTitle">
          {#if tag_activeStatuses.length > 0 && tag_activeTags.length === 0}
            {tag_activeStatuses.map(statusLabel).join(" · ")}
          {:else if tag_activeTags.length === 1 && tag_activeStatuses.length === 0}
            {tag_activeTags[0]}
          {:else}
            {[...tag_activeStatuses.map(statusLabel), ...tag_activeTags].join(` ${modeLabel(tag_tagMode)} `)}
          {/if}
        </span>
        {#if tag_loading}
          <svg width="13" height="13" viewBox="0 0 256 256" fill="currentColor" class="anim-spin" style="color:var(--text-faint)" aria-hidden="true">
            <path d="M232,128a104,104,0,0,1-208,0c0-41,23.81-78.36,60.66-95.27a8,8,0,0,1,6.68,14.54C60.15,61.59,40,93.27,40,128a88,88,0,0,0,176,0c0-34.73-20.15-66.41-51.34-80.73a8,8,0,0,1,6.68-14.54C208.19,49.64,232,87,232,128Z"/>
          </svg>
        {:else}
          <span class="splitResultCount">
            {t("browse.tag.resultCount", { shown: `${tag_totalVisible}${tag_hasMore ? "+" : ""}` })}
            {#if sourceCacheLoading || sourceCacheEnriching}
              {t("browse.tag.caching")}
            {/if}
          </span>
        {/if}
      </div>

      {#if tag_loading && tag_mergedResults.length === 0}
        <div class="tagGrid" bind:this={tag_gridEl}>
          {#each Array(48) as _, i (i)}
            <div class="skCard"><div class="skeleton skCover"></div><div class="skeleton skTitle"></div></div>
          {/each}
        </div>
      {:else if tag_mergedResults.length > 0}
        <div class="tagGrid" bind:this={tag_gridEl}>
          {#each tag_mergedResults as m, i (`${m.extensionId}-${m.sourceEntryId}`)}
            <button class="card" onclick={() => onPreview(m)}>
              <div class="coverWrap">
                <Thumbnail src={resolvedCover(m.id, m.thumbnailUrl)} fallbackSrc={m.metadata?.coverUrl} alt={m.title} class="cover" priority={i < 12 ? 12 - i : 0} id={m.id} contentType={m.contentType} />
                {#if isInLibrary(m)}<span class="inLibBadge">{t("browse.common.saved")}</span>{/if}
              </div>
              <p class="cardTitle">{m.title}</p>
            </button>
          {/each}
          {#if tag_loadingMore}
            {#each Array(12) as _, i (i)}
              <div class="skCard"><div class="skeleton skCover"></div><div class="skeleton skTitle"></div></div>
            {/each}
          {:else if tag_hasMore}
            <div class="loadMoreRow">
              <button class="loadMoreBtn" onclick={tagLoadMore}>{t("browse.common.loadMore")}</button>
            </div>
          {/if}
        </div>
      {:else}
        <div class="empty">
          <p class="emptyText">{t("browse.common.noResults")}</p>
          <p class="emptyHint">
            {#if tag_activeTags.length > 1 && tag_tagMode === "AND"}{t("browse.tag.noResultsHintAnd")}
            {:else}{t("browse.tag.noResultsHint")}
            {/if}
          </p>
        </div>
      {/if}
    {/if}
  </div>
</div>

<style>
  .tagDataWarning       { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sp-2); margin: 0 var(--sp-4) var(--sp-2); padding: 7px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); color: var(--text-muted); font-size: var(--text-xs); }
  .tagDataWarning button { border: 0; background: none; color: var(--accent-fg); font-size: var(--text-xs); cursor: pointer; }
  .splitRoot            { flex: 1; display: flex; overflow: hidden; }
  .splitSidebar         { width: 180px; flex-shrink: 0; border-right: 1px solid var(--border-dim); overflow: hidden; display: flex; flex-direction: column; }
  .splitSearchWrap      { display: flex; align-items: center; gap: var(--sp-1); padding: var(--sp-2) var(--sp-3); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; }
  .splitSearchIcon      { color: var(--text-faint); flex-shrink: 0; }
  .splitSearchInput     { flex: 1; background: none; border: none; outline: none; font-size: var(--text-xs); color: var(--text-primary); font-family: var(--font-ui); min-width: 0; }
  .splitSearchInput::placeholder { color: var(--text-faint); }
  .splitSearchClear     { color: var(--text-faint); font-size: 13px; line-height: 1; background: none; border: none; cursor: pointer; padding: 2px; transition: color var(--t-base); }
  .splitSearchClear:hover { color: var(--text-muted); }
  .splitList            { flex: 1; overflow-y: auto; padding: var(--sp-1); scrollbar-width: thin; scrollbar-color: var(--border-dim) transparent; }
  .splitSectionLabel    { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; color: var(--text-faint); padding: var(--sp-2) var(--sp-3) var(--sp-1); pointer-events: none; user-select: none; }
  .splitSectionLabelSpaced { margin-top: var(--sp-2); border-top: 1px solid var(--border-dim); padding-top: var(--sp-3); }
  .splitItem            { display: flex; align-items: center; gap: var(--sp-2); width: 100%; padding: 7px var(--sp-3); border-radius: var(--radius-md); border: 1px solid transparent; background: none; text-align: left; cursor: pointer; transition: background var(--t-fast), border-color var(--t-fast); }
  .splitItem:hover      { background: var(--bg-raised); border-color: var(--border-dim); }
  .splitItemActive      { background: var(--accent-muted); border-color: var(--accent-dim); }
  .splitItemActive:hover { background: var(--accent-muted); }
  .splitItemLabel       { font-size: var(--text-xs); color: var(--text-muted); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .splitItemActive .splitItemLabel { color: var(--accent-fg); font-weight: var(--weight-medium); }
  .splitEmpty           { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); padding: var(--sp-3); margin: 0; }
  .splitContent         { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
  .splitContentHeader   { display: flex; align-items: center; justify-content: space-between; padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; gap: var(--sp-2); }
  .splitContentTitle    { font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: var(--tracking-tight); }
  .splitResultCount     { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); flex-shrink: 0; }
  .tagActiveBar         { display: flex; align-items: flex-start; gap: var(--sp-2); padding: var(--sp-2) var(--sp-4); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; flex-wrap: wrap; }
  .tagPillRow           { display: flex; flex-wrap: wrap; gap: var(--sp-1); flex: 1; min-width: 0; }
  .tagPill              { display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; background: var(--accent-muted); border: 1px solid var(--accent-dim); border-radius: var(--radius-sm); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--accent-fg); }
  .tagPillStatus        { background: color-mix(in srgb, var(--color-info, #4a90d9) 12%, transparent); border-color: color-mix(in srgb, var(--color-info, #4a90d9) 30%, transparent); color: var(--color-info, #4a90d9); }
  .tagPillRemove        { color: currentColor; opacity: 0.6; font-size: 13px; line-height: 1; background: none; border: none; cursor: pointer; padding: 0; transition: opacity var(--t-base); }
  .tagPillRemove:hover  { opacity: 1; }
  .tagBarRight          { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .tagModeToggle        { display: flex; border: 1px solid var(--border-dim); border-radius: var(--radius-md); overflow: hidden; }
  .tagModeBtn           { display: flex; align-items: center; gap: 4px; padding: 4px 8px; font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--text-faint); background: none; border: none; border-right: 1px solid var(--border-dim); cursor: pointer; transition: color var(--t-base), background var(--t-base); }
  .tagModeBtn:last-child { border-right: none; }
  .tagModeBtn:hover     { color: var(--text-muted); background: var(--bg-raised); }
  .tagModeBtnActive     { color: var(--accent-fg); background: var(--accent-muted); }
  .tagModeBtnActive:hover { color: var(--accent-fg); background: var(--accent-muted); }
  .tagClearAll          { display: flex; align-items: center; font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--text-faint); padding: 4px 8px; border-radius: var(--radius-md); border: 1px solid var(--border-dim); background: none; cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .tagClearAll:hover    { color: var(--color-error); border-color: color-mix(in srgb, var(--color-error) 40%, transparent); background: var(--color-error-bg, color-mix(in srgb, var(--color-error) 8%, transparent)); }
  .tagCheckMark         { font-size: var(--text-xs); color: var(--accent-fg); margin-left: auto; }
  .tagGrid              { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: var(--sp-4); padding: var(--sp-4); overflow-y: auto; flex: 1; align-content: start; }
  .loadMoreRow          { grid-column: 1 / -1; display: flex; justify-content: center; padding: var(--sp-2) 0 var(--sp-4); }
  .loadMoreBtn          { font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); color: var(--text-faint); background: none; border: 1px solid var(--border-dim); border-radius: var(--radius-md); padding: 6px 20px; cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .loadMoreBtn:hover    { color: var(--text-muted); border-color: var(--border-strong); background: var(--bg-raised); }
  .card                 { background: none; border: none; padding: 0; cursor: pointer; text-align: left; display: flex; flex-direction: column; gap: var(--sp-2); }
  .coverWrap            { position: relative; aspect-ratio: 2/3; border-radius: var(--radius-md); clip-path: inset(0 round var(--radius-md)); background: var(--bg-raised); border: 1px solid var(--border-dim); }
  .cardTitle            { font-size: var(--text-sm); color: var(--text-secondary); line-height: var(--leading-snug); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; transition: color var(--t-base); }
  .inLibBadge           { position: absolute; top: var(--sp-2); left: var(--sp-2); font-family: var(--font-ui); font-size: 9px; letter-spacing: var(--tracking-wide); background: var(--accent-muted); color: var(--accent-fg); border: 1px solid var(--accent-dim); border-radius: var(--radius-sm); padding: 1px 5px; }
  .skCard               { display: flex; flex-direction: column; gap: var(--sp-2); }
  .skeleton             { position: relative; overflow: hidden; border-radius: var(--radius-sm); background: var(--bg-raised); }
  .skeleton::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--bg-overlay, color-mix(in srgb, var(--bg-raised) 80%, var(--text-primary) 6%)), transparent); transform: translateX(-100%); animation: gpu-shimmer 1.6s ease-in-out infinite; }
  .skCover              { aspect-ratio: 2/3; width: 100%; border-radius: var(--radius-md); }
  .skTitle              { height: 10px; width: 80%; }
  .empty                { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-2); padding: var(--sp-8); }
  .emptyIcon            { color: var(--text-faint); opacity: 0.5; }
  .emptyText            { font-size: var(--text-sm); color: var(--text-muted); font-weight: var(--weight-medium); margin: 0; }
  .emptyHint            { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); margin: 0; }
  @keyframes anim-spin  { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
  .anim-spin            { animation: anim-spin 0.8s linear infinite; }
</style>
