<script lang="ts">
  import { isInLibrary } from "#lib/state/library.svelte.ts";
  import { onDestroy, untrack } from "svelte";
  import { tsunagu }            from "#lib/server-adapters/tsunagu/index.ts";
  import { settingsState, updateSettings } from "#lib/state/settings.svelte.ts";
  import { sourceErrorInfo } from "#lib/core/sourceErrors.ts";
  import { resolvedCover } from "#lib/core/cover/coverResolver.ts";
  import Thumbnail              from "#lib/components/shared/manga/Thumbnail.svelte";
  import ChapterCompleteness from "#lib/components/shared/manga/ChapterCompleteness.svelte";
  import ExtensionIcon          from "#lib/components/extensions/ExtensionIcon.svelte";
  import type { Manga, Source } from "#lib/types/index.ts";
  import { toBrowseManga } from "#lib/components/browse/lib/searchFilter.ts";
  import { countKeywordResults, orderKeywordResultGroups, orderKeywordSources, rankSearchResultsByTitle } from "#lib/components/browse/lib/keywordRanking.ts";
  import { recordSearchHistory } from "#lib/core/searchHistory.ts";
  import { readPopularViewSnapshot, savePopularViewSnapshot, canRestorePopularScrollTop } from "#lib/components/browse/lib/searchTabSessions.ts";
  import {
    readKeywordSearchSnapshot,
    saveKeywordSearchSnapshot,
    clearKeywordSearchSnapshot,
    type KeywordSearchRow,
  } from "#lib/components/browse/lib/keywordSearchSession.ts";
  import { langBadge } from "#lib/core/lang.ts";
  import { reconcileShuffledOrder } from "#lib/components/browse/lib/shuffle.ts";
  import { shufflePopularResultsBySource } from "#lib/components/browse/lib/popularPagination.ts";
  import { filterEnabledSources, setSourceEnabled } from "#lib/components/browse/lib/sourceParticipation.ts";
  import { t, tSplit } from "#lib/i18n/index.svelte.ts";
  import { startPerformanceSpan, type PerformanceSampleStatus } from "#lib/core/performance/performanceMetrics.ts";
  import { KEYWORD_GROUP_RENDER_PAGE, KEYWORD_SEARCH_DEBOUNCE_MS, POPULAR_INITIAL_RENDER_COUNT, initialKeywordRenderCount, keywordCoverPriority, nextKeywordRenderCount, popularCoverPriority, renderPopularResults, runKeywordTasks } from "#lib/components/browse/lib/keywordSearchPolicy.ts";
  import { horizontalRailScrollLeft, shouldShowKeywordSource, shouldStartHorizontalRailDrag, shouldShowPopularLoadingSkeleton, summarizeKeywordSourceStates, type HorizontalRailPointerState } from "#lib/components/browse/lib/searchRails.ts";

  interface Props {
    allSources:        Source[];
    availableLangs:    string[];
    hasMultipleLangs:  boolean;
    loadingSources:    boolean;
    pendingPrefill:    string;
    popularResults:    Manga[];
    popularLoading:    boolean;
    popularExhausted:  boolean;
    onPopularLoadMore: () => void;
    sourceCache:       Map<string, unknown>;
    query:             string;
    searchScope:       string;
    migrationMode:     boolean;
    migrationSourceTitle: string;
    migrationSourceChapterCount: number;
    onCancelMigration: () => void;
    migrationReturnLabel?: string;
    onQueryChange:     (q: string) => void;
    onPrefillConsumed: () => void;
    onSearchActivity:  (active: boolean) => void;
    onPreview:         (m: Manga) => void;
    onOpenDetail:      (m: Manga) => void;
    onOpenSource:      (source: Source, query: string) => void;
  }
  let {
    allSources, availableLangs, hasMultipleLangs, loadingSources,
    pendingPrefill, popularResults, popularLoading, popularExhausted, onPopularLoadMore,
    sourceCache,
    query, searchScope, migrationMode, migrationSourceTitle, migrationSourceChapterCount, onCancelMigration, migrationReturnLabel, onQueryChange,
    onPrefillConsumed, onSearchActivity, onPreview, onOpenDetail, onOpenSource,
  }: Props = $props();

  const snapshotScope = untrack(() => searchScope);
  const restoredPopularView = untrack(() => readPopularViewSnapshot());
  const restoredKeywordSearch = untrack(() => readKeywordSearchSnapshot(query, snapshotScope));
  let restoringKeywordSearch = restoredKeywordSearch !== null;

  let kw_results:       SourceResult[] = $state(restoredKeywordSearch?.results ?? []);
  let kw_showAdvanced   = $state(restoredKeywordSearch?.showAdvanced ?? false);
  let kw_showOnlyResults = $state(true);
  let kw_selectedLangs: Set<string> = $state(new Set(restoredKeywordSearch?.selectedLangs ?? []));
  let kw_inputEl:       HTMLInputElement | null = $state(null);
  let kw_abortCtrl:     AbortController | null = null;
  let kw_debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let kw_localQuery     = $state(restoredKeywordSearch?.localQuery ?? "");
  let kw_pending        = $state(false);
  let kw_resultsEl: HTMLDivElement | undefined = $state();
  const sourceRailPointers = new WeakMap<HTMLElement, {
    state: HorizontalRailPointerState;
    captureTarget: HTMLElement;
  }>();

  function sourceRailPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    const rail = event.currentTarget as HTMLElement;
    // Capture on the actual card, not the rail container. Capturing the parent
    // retargets pointerup/click to the rail and can prevent the card button
    // from receiving its click handler.
    const captureTarget = (event.target as HTMLElement).closest<HTMLElement>(".srchCard") ?? rail;
    sourceRailPointers.set(rail, {
      state: {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startScrollLeft: rail.scrollLeft,
        dragged: false,
      },
      captureTarget,
    });
    try { captureTarget.setPointerCapture(event.pointerId); } catch { /* The card may have been removed during navigation. */ }
  }

  function sourceRailPointerMove(event: PointerEvent) {
    const rail = event.currentTarget as HTMLElement;
    const tracked = sourceRailPointers.get(rail);
    const state = tracked?.state;
    if (!state || state.pointerId !== event.pointerId) return;
    if (!state.dragged && !shouldStartHorizontalRailDrag(state.startX, state.startY, event.clientX, event.clientY)) return;
    state.dragged = true;
    rail.classList.add("sourceGroupGridDragging");
    rail.scrollLeft = horizontalRailScrollLeft(state.startScrollLeft, state.startX, event.clientX);
    if (event.cancelable) event.preventDefault();
  }

  function sourceRailPointerUp(event: PointerEvent, suppressClick = true) {
    const rail = event.currentTarget as HTMLElement;
    const tracked = sourceRailPointers.get(rail);
    const state = tracked?.state;
    if (!state || !tracked || state.pointerId !== event.pointerId) return;
    sourceRailPointers.delete(rail);
    rail.classList.remove("sourceGroupGridDragging");
    if (state.dragged && suppressClick) {
      rail.dataset.suppressNextCardClick = "true";
      setTimeout(() => { delete rail.dataset.suppressNextCardClick; }, 0);
    }
    try {
      if (tracked.captureTarget.hasPointerCapture(event.pointerId)) {
        tracked.captureTarget.releasePointerCapture(event.pointerId);
      }
    } catch { /* Pointer capture may already have been released by the browser. */ }
  }

  function sourceRailCardClick(event: MouseEvent, manga: Manga) {
    const rail = (event.currentTarget as HTMLElement).closest<HTMLElement>(".sourceGroupGrid");
    if (rail?.dataset.suppressNextCardClick === "true") {
      delete rail.dataset.suppressNextCardClick;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onOpenDetail(manga);
  }
  let kw_restoreScrollTop = $state<number | null>(restoredKeywordSearch?.scrollTop ?? null);
  let kwFirstCoverFinish: ((status?: PerformanceSampleStatus) => void) | null = null;
  let popFirstCoverFinish: ((status?: PerformanceSampleStatus) => void) | null = null;

  const kw_recentSearches = $derived(settingsState.settings.searchHistory ?? []);

  function kwRecordSearch(value: string) {
    updateSettings({ searchHistory: recordSearchHistory(settingsState.settings.searchHistory, value) });
  }

  function kwUseRecentSearch(value: string) {
    if (kw_debounceTimer) clearTimeout(kw_debounceTimer);
    kw_localQuery = value;
    kw_pending = false;
    onQueryChange(value);
    kwRecordSearch(value);
    void kwDoSearch(value);
  }

  function kwClearSearchHistory() {
    updateSettings({ searchHistory: [] });
  }

  type SourceResult = KeywordSearchRow;

  let kw_loadingMore = $state(false);
  let kw_sentinel: HTMLDivElement | undefined = $state();
  let kw_observer: IntersectionObserver | null = null;

  const RENDER_PAGE = 36;
  const restoredKeywordRenderCounts = restoredKeywordSearch?.renderCounts
    ? Object.fromEntries(restoredKeywordSearch.renderCounts)
    : Object.fromEntries((restoredKeywordSearch?.results ?? []).map((row) => [
        row.source.id,
        initialKeywordRenderCount(restoredKeywordSearch?.renderCount),
      ]));
  let kw_renderCounts = $state<Record<string, number>>(restoredKeywordRenderCounts);

  let pop_renderCount = $state(restoredPopularView?.renderCount ?? POPULAR_INITIAL_RENDER_COUNT);
  let pop_shuffled = $state(restoredPopularView?.shuffled ?? false);
  let pop_shuffledIds = $state<string[]>(restoredPopularView?.shuffledIds ?? []);
  let pop_renderSentinel: HTMLDivElement | undefined = $state();
  let pop_renderObserver: IntersectionObserver | null = null;
  let pop_resultsEl: HTMLDivElement | undefined = $state();
  let pop_restoreScrollTop = $state<number | null>(restoredPopularView?.scrollTop ?? null);

  $effect(() => {
    if (!allSources.length || restoringKeywordSearch) return;
    kw_selectedLangs = new Set(availableLangs);
  });

  $effect(() => {
    const incoming = query.trim();
    const current = untrack(() => kw_localQuery.trim());
    if (incoming === current) return;

    untrack(() => {
      if (kw_debounceTimer) clearTimeout(kw_debounceTimer);
      kw_localQuery = incoming;
      kw_pending = false;
      if (!incoming) {
        kw_abortCtrl?.abort();
        kw_results = [];
        return;
      }
      kwRecordSearch(incoming);
      void kwDoSearch(incoming);
    });
  });

  $effect(() => {
    if (!loadingSources && pendingPrefill && allSources.length) {
      const q = pendingPrefill.trim();
      onPrefillConsumed();
      if (!q) return;
      kw_localQuery = q;
      onQueryChange(q);
      kwRecordSearch(q);
      kwDoSearch(q);
    }
  });

  async function kwResumePendingSearch(sources: Source[]) {
    const pending = kw_results.filter((row) => row.loading);
    if (!pending.length) return;

    kw_abortCtrl?.abort();
    const ctrl = new AbortController();
    kw_abortCtrl = ctrl;
    const currentSources = new Map(sources.map((source) => [source.id, source]));
    const searchQuery = kw_localQuery.trim();

    onSearchActivity(true);
    try {
      await runKeywordTasks(pending, async (savedRow) => {
        const source = currentSources.get(savedRow.source.id);
        const index = kw_results.findIndex((row) => row.source.id === savedRow.source.id);
        if (index < 0 || ctrl.signal.aborted) return;

        if (!source) {
          kw_results[index] = { ...kw_results[index], loading: false, error: t("common.error") };
          return;
        }

        try {
          const result = await tsunagu.search(source.id, searchQuery, 1, undefined, ctrl.signal);
          if (ctrl.signal.aborted) return;
          const mangas = rankSearchResultsByTitle(
            result.results.map((item) => toBrowseManga(item, source.id, source.id, source.contentType)),
            searchQuery,
          );
          const currentIndex = kw_results.findIndex((row) => row.source.id === source.id);
          if (currentIndex < 0) return;
          kw_results[currentIndex] = {
            ...kw_results[currentIndex],
            source,
            mangas,
            loading: false,
            page: 1,
            hasMore: !!result.hasNextPage,
            error: null,
          };
        } catch (error: any) {
          if (ctrl.signal.aborted || error?.name === "AbortError") return;
          const info = sourceErrorInfo(error);
          const currentIndex = kw_results.findIndex((row) => row.source.id === savedRow.source.id);
          if (currentIndex < 0) return;
          kw_results[currentIndex] = {
            ...kw_results[currentIndex],
            loading: false,
            error: info?.label ?? error?.message ?? t("common.error"),
          };
        }
      }, ctrl.signal);
    } finally {
      onSearchActivity(false);
    }
  }

  $effect(() => {
    const sources = allSources;
    if (!sources.length) return;
    const q = untrack(() => kw_localQuery);
    if (!q.trim()) return;

    untrack(() => {
      if (restoringKeywordSearch) {
        restoringKeywordSearch = false;
        void kwResumePendingSearch(sources);
      } else {
        void kwDoSearch(q);
      }
    });
  });

  $effect(() => {
    const element = kw_resultsEl;
    const target = kw_restoreScrollTop;
    if (target === null || target <= 0 || loadingSources || kw_anyLoading || !element) return;
    const frame = requestAnimationFrame(() => {
      if (kw_resultsEl !== element || kw_restoreScrollTop !== target) return;
      element.scrollTop = target;
      kw_restoreScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  function kwHandleInput(value: string) {
    kw_localQuery = value;
    kw_abortCtrl?.abort();
    kw_abortCtrl = null;
    if (kw_debounceTimer) {
      clearTimeout(kw_debounceTimer);
      kw_debounceTimer = null;
    }
    if (!value.trim()) {
      kw_results = [];
      kw_pending = false;
      onQueryChange("");
      return;
    }
    kw_pending = true;
    // Notify the parent immediately so Popular can stop competing for the sandbox.
    onQueryChange(value);
    kw_debounceTimer = setTimeout(() => {
      kw_debounceTimer = null;
      if (kw_localQuery.trim() !== value.trim()) return;
      kw_pending = false;
      kwRecordSearch(value);
      void kwDoSearch(value);
    }, KEYWORD_SEARCH_DEBOUNCE_MS);
  }

  const kw_disabledPopularSourceIds = $derived(new Set(settingsState.settings.disabledPopularSourceIds ?? []));
  const kw_disabledSearchSourceIds = $derived(new Set(settingsState.settings.disabledSearchSourceIds ?? []));
  const kw_enabledPopularSourceCount = $derived(filterEnabledSources(allSources, [...kw_disabledPopularSourceIds]).length);
  const kw_languagePriority = $derived.by(() => {
    const saved = settingsState.settings.extensionLanguageOrder ?? [];
    const valid = [...new Set(saved.filter((lang) => availableLangs.includes(lang)))];
    return [...valid, ...availableLangs.filter((lang) => !valid.includes(lang))];
  });

  const kw_visibleSources = $derived.by(() => {
    let srcs = filterEnabledSources(allSources, [...kw_disabledSearchSourceIds]);
    if (kw_selectedLangs.size > 0)
      srcs = srcs.filter((source) => kw_selectedLangs.has(source.lang));
    return orderKeywordSources(
      srcs,
      settingsState.settings.pinnedSourceIds ?? [],
      kw_languagePriority,
    );
  });

  function kwRecordFirstCover() {
    if (kw_localQuery.trim() && kwFirstCoverFinish) {
      kwFirstCoverFinish("success");
      kwFirstCoverFinish = null;
    } else if (!kw_localQuery.trim() && popFirstCoverFinish) {
      popFirstCoverFinish("success");
      popFirstCoverFinish = null;
    }
  }

  $effect(() => {
    const loading = popularLoading;
    const hasResults = popularResults.length > 0;
    const isPopularView = !kw_localQuery.trim();
    if (isPopularView && loading && !hasResults && !popFirstCoverFinish) {
      popFirstCoverFinish = startPerformanceSpan("browse.popular.first_cover");
    } else if (isPopularView && !loading && !hasResults && popFirstCoverFinish) {
      popFirstCoverFinish("empty");
      popFirstCoverFinish = null;
    }
  });

  async function kwDoSearch(q: string) {
    const trimmed = q.trim();
    kw_abortCtrl?.abort();
    kw_abortCtrl = null;
    kwFirstCoverFinish?.("cancelled");
    kwFirstCoverFinish = null;
    popFirstCoverFinish?.("cancelled");
    popFirstCoverFinish = null;
    if (!trimmed) {
      kw_results = [];
      kw_pending = false;
      return;
    }
    const visible = kw_visibleSources;
    if (!visible.length) {
      kw_results = [];
      kw_pending = false;
      return;
    }
    const ctrl = new AbortController();
    kw_abortCtrl = ctrl;
    const finishFirstResponse = startPerformanceSpan("browse.keyword.first_response");
    const finishFirstResult = startPerformanceSpan("browse.keyword.first_result");
    const finishFirstPage = startPerformanceSpan("browse.keyword.first_page_complete");
    const finishFirstCover = startPerformanceSpan("browse.keyword.first_cover");
    kwFirstCoverFinish = finishFirstCover;
    let firstResponseRecorded = false;
    let firstResultRecorded = false;
    let successfulResponses = 0;
    let resultCount = 0;

    const recordFirstResponse = (status: PerformanceSampleStatus) => {
      if (firstResponseRecorded) return;
      firstResponseRecorded = true;
      finishFirstResponse(status);
    };
    const recordFirstResult = (status: PerformanceSampleStatus) => {
      if (firstResultRecorded) return;
      firstResultRecorded = true;
      finishFirstResult(status);
    };

    kw_results = visible.map((src) => ({ source: src, mangas: [], loading: true, error: null, page: 1, hasMore: false }));
    kw_renderCounts = {};
    const idxOf = new Map(visible.map((src, i) => [src.id, i]));

    await runKeywordTasks(visible, async (src) => {
      const idx = idxOf.get(src.id)!;
      const finishSource = startPerformanceSpan(`browse.keyword.source:${src.displayName}`);
      let sourceStatus: PerformanceSampleStatus = "success";
      try {
        const pkgName = src.id;
        const result = await tsunagu.search(pkgName, trimmed, 1, undefined, ctrl.signal);
        if (ctrl.signal.aborted) { sourceStatus = "cancelled"; return; }
        const mangas = rankSearchResultsByTitle(
          result.results.map((r) => toBrowseManga(r, pkgName, src.id, src.contentType)),
          trimmed,
        );
        successfulResponses++;
        resultCount += mangas.length;
        sourceStatus = mangas.length > 0 ? "success" : "empty";
        recordFirstResponse(sourceStatus);
        if (mangas.length > 0) recordFirstResult("success");
        kw_results[idx] = { ...kw_results[idx], mangas, loading: false, page: 1, hasMore: !!result.hasNextPage };
      } catch (e: any) {
        if (ctrl.signal.aborted || e?.name === "AbortError") { sourceStatus = "cancelled"; return; }
        const info = sourceErrorInfo(e);
        sourceStatus = info?.code === "SOURCE_NOT_FOUND" ? "empty" : "error";
        recordFirstResponse(sourceStatus);
        if (info?.code === "SOURCE_NOT_FOUND") {
          kw_results[idx] = { ...kw_results[idx], loading: false, error: null };
        } else {
          kw_results[idx] = { ...kw_results[idx], loading: false, error: info?.label ?? e.message ?? t("common.error") };
        }
      } finally {
        finishSource(sourceStatus);
      }
    }, ctrl.signal);

    if (!firstResponseRecorded) recordFirstResponse(ctrl.signal.aborted ? "cancelled" : "empty");
    if (!firstResultRecorded) {
      recordFirstResult(ctrl.signal.aborted ? "cancelled" : resultCount > 0 ? "success" : successfulResponses > 0 ? "empty" : "error");
    }
    finishFirstPage(ctrl.signal.aborted ? "cancelled" : resultCount > 0 ? "success" : successfulResponses > 0 ? "empty" : "error");
    if (kwFirstCoverFinish === finishFirstCover && resultCount === 0) {
      finishFirstCover(ctrl.signal.aborted ? "cancelled" : successfulResponses > 0 ? "empty" : "error");
      kwFirstCoverFinish = null;
    }
  }

  async function kwLoadMore() {
    if (kw_loadingMore || !kw_allDone) return;
    const ctrl = kw_abortCtrl;
    if (!ctrl || ctrl.signal.aborted) return;
    const targets = kw_results
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => r.hasMore && !r.loading && !r.error);
    if (!targets.length) return;
    const trimmed = kw_localQuery.trim();
    if (!trimmed) return;
    kw_loadingMore = true;
    try {
      await runKeywordTasks(targets, async ({ r, i }) => {
        const next = r.page + 1;
        try {
          const result = await tsunagu.search(r.source.id, trimmed, next, undefined, ctrl.signal);
          if (ctrl.signal.aborted) return;
          const mangas = result.results
            .map((x) => toBrowseManga(x, r.source.id, r.source.id, r.source.contentType));
          const seen = new Set(kw_results[i].mangas.map((item) => item.id));
          const appended = mangas.filter((item) => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          });
          kw_results[i] = {
            ...kw_results[i],
            mangas: rankSearchResultsByTitle([...kw_results[i].mangas, ...appended], trimmed),
            page: next,
            hasMore: !!result.hasNextPage,
            error: null,
          };
        } catch (error: any) {
          if (ctrl.signal.aborted || error?.name === "AbortError") return;
          const info = sourceErrorInfo(error);
          kw_results[i] = { ...kw_results[i], error: info?.label ?? error?.message ?? t("common.error") };
        }
      }, ctrl.signal);
    } finally {
      kw_loadingMore = false;
    }
  }

  function kwToggleLang(lang: string) {
    const next = new Set(kw_selectedLangs);
    if (next.has(lang)) { if (next.size === 1) return; next.delete(lang); }
    else next.add(lang);
    kw_selectedLangs = next;
    if (kw_localQuery.trim()) void kwDoSearch(kw_localQuery);
  }

  function kwToggleSearchSource(sourceId: string, enabled: boolean) {
    updateSettings({
      disabledSearchSourceIds: setSourceEnabled(
        settingsState.settings.disabledSearchSourceIds ?? [],
        sourceId,
        enabled,
      ),
    });
    if (kw_localQuery.trim()) void kwDoSearch(kw_localQuery);
  }

  function kwTogglePopularSource(sourceId: string, enabled: boolean) {
    updateSettings({
      disabledPopularSourceIds: setSourceEnabled(
        settingsState.settings.disabledPopularSourceIds ?? [],
        sourceId,
        enabled,
      ),
    });
  }

  function kwMoveLanguage(lang: string, delta: number) {
    const order = [...(settingsState.settings.extensionLanguageOrder ?? ["pt-br", "en", "all"])];
    const index = order.indexOf(lang);
    const nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return;
    [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
    updateSettings({ extensionLanguageOrder: order });
  }

  const kw_visibleCount = $derived(kw_visibleSources.length);
  const kw_anyLoading   = $derived(kw_results.some((r) => r.loading));
  const kw_allDone      = $derived(kw_visibleCount === 0 || (kw_results.length > 0 && kw_results.every((r) => !r.loading)));
  const kw_hasResults   = $derived(kw_results.some((r) => r.mangas.length > 0));
  const kw_sourceStatus = $derived(summarizeKeywordSourceStates(kw_results));
  const kw_searchingParts = $derived(tSplit("browse.keyword.searchingSources", "count", { count: kw_visibleCount }));

  // Keep each extension's matches separate. Duplicate titles across sources are valid discoveries.
  const kw_resultCount = $derived(countKeywordResults(kw_results));
  function kwRenderCount(sourceId: string): number {
    return initialKeywordRenderCount(kw_renderCounts[sourceId] ?? KEYWORD_GROUP_RENDER_PAGE);
  }
  const kw_renderedGroups = $derived.by(() => {
    const groups = orderKeywordResultGroups(kw_results);
    let coverIndex = 0;
    return groups
      .map((row) => ({
        ...row,
        rendered: row.mangas.slice(0, kwRenderCount(row.source.id)).map((m) => ({
          ...m,
          _priority: keywordCoverPriority(coverIndex++),
        })),
      }))
      .filter((row) => shouldShowKeywordSource(kw_showOnlyResults, row.mangas.length, row.loading, row.error));
  });
  // Keep the chosen shuffle order across route changes and append newly loaded items without moving existing cards.
  $effect(() => {
    if (!pop_shuffled || popularResults.length === 0) return;
    const next = reconcileShuffledOrder(pop_shuffledIds, popularResults.map((manga) => manga.id));
    if (next.length !== pop_shuffledIds.length || next.some((id, index) => id !== pop_shuffledIds[index])) {
      pop_shuffledIds = next;
    }
  });
  const pop_orderedResults = $derived.by(() => {
    if (!pop_shuffled) return popularResults;
    const byId = new Map(popularResults.map((manga) => [manga.id, manga]));
    return pop_shuffledIds.map((id) => byId.get(id)).filter((manga): manga is Manga => !!manga);
  });
  const pop_renderedResults = $derived(renderPopularResults(pop_orderedResults, pop_renderCount));

  function popShuffle() {
    pop_shuffled = true;
    pop_shuffledIds = shufflePopularResultsBySource(
      popularResults,
      (manga) => manga.extensionId ?? manga.sourceId ?? manga.source?.id ?? "__unknown__",
    ).map((manga) => manga.id);
    pop_renderCount = Math.max(POPULAR_INITIAL_RENDER_COUNT, Math.min(pop_renderCount, popularResults.length));
    pop_restoreScrollTop = null;
    if (pop_resultsEl) pop_resultsEl.scrollTop = 0;
  }

  $effect(() => {
    kw_observer?.disconnect();
    if (!kw_sentinel) return;
    kw_observer = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      if (!kw_localQuery.trim()) {
        if (!popularExhausted && !popularLoading) onPopularLoadMore();
      } else {
        kwLoadMore();
      }
    }, { rootMargin: "600px" });
    kw_observer.observe(kw_sentinel);
    return () => kw_observer?.disconnect();
  });

  function observeKeywordGroup(node: HTMLElement, initial: {
    sourceId: string;
    renderCount: number;
    availableCount: number;
  }) {
    let current = initial;
    let observer: IntersectionObserver | null = null;

    const observe = () => {
      observer?.disconnect();
      if (typeof IntersectionObserver === "undefined") return;
      const root = node.parentElement;
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        observer = null;

        const currentCount = kwRenderCount(current.sourceId);
        const nextCount = nextKeywordRenderCount(currentCount, current.availableCount);
        if (nextCount > currentCount) {
          kw_renderCounts = { ...kw_renderCounts, [current.sourceId]: nextCount };
        }
      }, { root, rootMargin: "0px 240px 0px 0px" });
      observer.observe(node);
    };

    observe();
    return {
      update(next: typeof initial) {
        const changed = next.sourceId !== current.sourceId ||
          next.renderCount !== current.renderCount ||
          next.availableCount !== current.availableCount;
        current = next;
        if (changed) observe();
      },
      destroy() {
        observer?.disconnect();
        observer = null;
      },
    };
  }

  $effect(() => {
    const element = pop_resultsEl;
    const target = pop_restoreScrollTop;
    const loading = popularLoading;
    void popularResults.length;
    if (target === null || !element) return;
    const frame = requestAnimationFrame(() => {
      if (pop_resultsEl !== element || pop_restoreScrollTop !== target) return;
      const maxScrollTop = Math.max(0, element.scrollHeight - element.clientHeight);
      // Restore as soon as the already-cached results can honor the saved
      // position; do not wait for slow background sources to finish their batch.
      if (!canRestorePopularScrollTop(target, maxScrollTop, loading)) return;
      element.scrollTop = Math.min(target, maxScrollTop);
      pop_restoreScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    pop_renderObserver?.disconnect();
    if (!pop_renderSentinel) return;
    pop_renderObserver = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      if (pop_renderCount < pop_orderedResults.length) {
        pop_renderCount = Math.min(pop_renderCount + RENDER_PAGE, pop_orderedResults.length);
      }
    }, { rootMargin: "1600px" });
    pop_renderObserver.observe(pop_renderSentinel);
    return () => pop_renderObserver?.disconnect();
  });

  onDestroy(() => {
    kwFirstCoverFinish?.("cancelled");
    kwFirstCoverFinish = null;
    popFirstCoverFinish?.("cancelled");
    popFirstCoverFinish = null;
    if (
      !kw_pending &&
      kw_localQuery.trim() &&
      kw_localQuery.trim() === query.trim()
    ) {
      saveKeywordSearchSnapshot({
        query,
        localQuery: kw_localQuery,
        results: kw_results,
        showAdvanced: kw_showAdvanced,
        selectedLangs: [...kw_selectedLangs],
        renderCount: Math.max(KEYWORD_GROUP_RENDER_PAGE, ...Object.values(kw_renderCounts)),
        renderCounts: kw_results.map((row) => [row.source.id, kwRenderCount(row.source.id)] as [string, number]),
        scrollTop: kw_resultsEl?.scrollTop ?? 0,
      }, snapshotScope);
    } else {
      clearKeywordSearchSnapshot(snapshotScope);
    }
    savePopularViewSnapshot({
      renderCount: pop_renderCount,
      shuffled: pop_shuffled,
      shuffledIds: pop_shuffledIds,
      scrollTop: pop_resultsEl?.scrollTop ?? pop_restoreScrollTop ?? 0,
    });
    kw_abortCtrl?.abort();
    kw_observer?.disconnect();
    pop_renderObserver?.disconnect();
    if (kw_debounceTimer) clearTimeout(kw_debounceTimer);
  });
</script>

<div class="keywordBar">
  <div class="searchBar">
    <svg width="14" height="14" viewBox="0 0 256 256" fill="currentColor" class="searchIcon" aria-hidden="true">
      <path d="M229.66,218.34l-50.07-50.07a88,88,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.31ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/>
    </svg>
    <input
      bind:this={kw_inputEl}
      value={kw_localQuery}
      oninput={(e) => kwHandleInput((e.target as HTMLInputElement).value)}
      class="searchInput"
      placeholder={t("browse.keyword.placeholder")}
    />
    {#if kw_pending || kw_anyLoading}
      <svg width="13" height="13" viewBox="0 0 256 256" fill="currentColor" class="anim-spin" style="color:var(--text-faint);flex-shrink:0" aria-hidden="true">
        <path d="M232,128a104,104,0,0,1-208,0c0-41,23.81-78.36,60.66-95.27a8,8,0,0,1,6.68,14.54C60.15,61.59,40,93.27,40,128a88,88,0,0,0,176,0c0-34.73-20.15-66.41-51.34-80.73a8,8,0,0,1,6.68-14.54C208.19,49.64,232,87,232,128Z"/>
      </svg>
    {:else if kw_localQuery}
      <button class="clearBtn" title={t("common.clear")} onclick={() => { kwHandleInput(""); kw_inputEl?.focus(); }}>×</button>
    {/if}
    {#if hasMultipleLangs || allSources.length > 1}
      <button
        class="advancedBtn"
        class:advancedBtnActive={kw_showAdvanced}
        title={t("browse.keyword.advancedOptions")}
        onclick={() => (kw_showAdvanced = !kw_showAdvanced)}
      >
        <svg width="13" height="13" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M40,88H73a32,32,0,0,0,62,0h81a8,8,0,0,0,0-16H135a32,32,0,0,0-62,0H40a8,8,0,0,0,0,16Zm64-24A16,16,0,1,1,88,80,16,16,0,0,1,104,64ZM216,168H183a32,32,0,0,0-62,0H40a8,8,0,0,0,0,16h81a32,32,0,0,0,62,0h33a8,8,0,0,0,0-16Zm-64,24a16,16,0,1,1,16-16A16,16,0,0,1,152,192Z"/>
        </svg>
      </button>
    {/if}
  </div>

  {#if migrationMode}
    <div class="migration-search-banner" role="status">
      <div class="migration-search-copy">
        <strong>{t("shared.migrate.searchingForMigration", { title: migrationSourceTitle })}</strong>
        <span>{t("shared.migrate.globalSearchLanguages", { languages: availableLangs.map(langBadge).join(" · ") })}{migrationSourceChapterCount > 0 ? ` · ${t("shared.migrate.currentSourceChapters", { count: migrationSourceChapterCount })}` : ""}</span>
      </div>
      <button type="button" onclick={onCancelMigration}>{migrationReturnLabel ?? t("shared.migrate.cancelMigration")}</button>
    </div>
  {/if}

  {#if !kw_localQuery.trim() && kw_recentSearches.length > 0}
    <div class="recentSearches">
      <div class="recentSearchesHeader">
        <span class="recentSearchesTitle">{t("browse.keyword.recentSearches")}</span>
        <button class="recentSearchesClear" type="button" onclick={kwClearSearchHistory}>{t("browse.keyword.clearSearchHistory")}</button>
      </div>
      <div class="recentSearchesList">
        {#each kw_recentSearches as entry (entry.query)}
          <button class="recentSearchChip" type="button" title={entry.query} onclick={() => kwUseRecentSearch(entry.query)}>{entry.query}</button>
        {/each}
      </div>
    </div>
  {/if}

  {#if kw_showAdvanced && (hasMultipleLangs || allSources.length > 1)}
    <div class="advancedPanel">
      <div class="advancedHeader">
        <span class="advancedTitle">{t("browse.keyword.languages")}</span>
        <div class="advancedActions">
          <button class="advancedLink" onclick={() => (kw_selectedLangs = new Set(availableLangs))}>{t("common.all")}</button>
          <button class="advancedLink" onclick={() => (kw_selectedLangs = new Set(availableLangs))}>{t("common.reset")}</button>
        </div>
      </div>
      <div class="langGrid">
        {#each kw_languagePriority as lang, index (lang)}
          <div class="langPriorityRow">
            <button class="langChip" class:langChipActive={kw_selectedLangs.has(lang)} onclick={() => kwToggleLang(lang)}>
              {langBadge(lang)}
            </button>
            <button class="priorityArrow" disabled={index === 0} onclick={() => kwMoveLanguage(lang, -1)} title={t("browse.keyword.moveLanguageUp")}>↑</button>
            <button class="priorityArrow" disabled={index === kw_languagePriority.length - 1} onclick={() => kwMoveLanguage(lang, 1)} title={t("browse.keyword.moveLanguageDown")}>↓</button>
          </div>
        {/each}
      </div>
      <div class="advancedDivider"></div>
      <div class="advancedHeader">
        <span class="advancedTitle">{t("browse.keyword.popularSources")}</span>
        <span class="advancedFooter">{kw_enabledPopularSourceCount} / {allSources.length}</span>
      </div>
      <p class="advancedDescription">{t("browse.keyword.popularSourcesHint")}</p>
      <div class="sourceSelectionList">
        {#each allSources as source (source.id)}
          <label class="sourceSelectionRow">
            <input
              type="checkbox"
              checked={!kw_disabledPopularSourceIds.has(source.id)}
              onchange={(event) => kwTogglePopularSource(source.id, (event.currentTarget as HTMLInputElement).checked)}
            />
            <ExtensionIcon src={source.iconUrl} alt="" size={16} />
            <span>{source.displayName}</span>
            <small>{langBadge(source.lang)}</small>
          </label>
        {/each}
      </div>
      <div class="advancedDivider"></div>
      <div class="advancedHeader">
        <span class="advancedTitle">{t("browse.keyword.searchSources")}</span>
        <span class="advancedFooter">{kw_visibleSources.length} / {allSources.length}</span>
      </div>
      <p class="advancedDescription">{t("browse.keyword.searchSourcesHint")}</p>
      <div class="sourceSelectionList">
        {#each allSources as source (source.id)}
          <label class="sourceSelectionRow">
            <input
              type="checkbox"
              checked={!kw_disabledSearchSourceIds.has(source.id)}
              onchange={(event) => kwToggleSearchSource(source.id, (event.currentTarget as HTMLInputElement).checked)}
            />
            <ExtensionIcon src={source.iconUrl} alt="" size={16} />
            <span>{source.displayName}</span>
            <small>{langBadge(source.lang)}</small>
          </label>
        {/each}
      </div>
      <div class="advancedDivider"></div>
      <div class="advancedFooter">
        {kw_searchingParts[0]}<strong>{kw_visibleCount}</strong>{kw_searchingParts[1]}
      </div>
    </div>
  {/if}
</div>

{#if !kw_localQuery.trim()}
  {#if shouldShowPopularLoadingSkeleton(loadingSources, popularLoading, popularResults.length)}
    <div class="searchGrid" bind:this={pop_resultsEl}>
      {#each Array(24) as _, i (i)}<div class="skCard"><div class="skeleton skCover"></div></div>{/each}
    </div>
  {:else if popularResults.length > 0}
    <div class="searchHeader">
      <span class="searchLabel">{t("browse.keyword.popular")}</span>
      <button class="popularShuffleButton" type="button" title={t("browse.keyword.shuffle")} aria-label={t("browse.keyword.shuffle")} onclick={popShuffle}>
        <svg width="13" height="13" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M220,48H168a8,8,0,0,0-6.4,3.2l-42.8,57.07L76.8,54.4A8,8,0,0,0,70.4,51.2H36a8,8,0,0,0,0,16H66.4l42.67,56.8L66.4,180.8H36a8,8,0,0,0,0,16H70.4a8,8,0,0,0,6.4-3.2l42.67-56.8,42.67,56.8a8,8,0,0,0,6.4,3.2H220a8,8,0,0,0,0-16H172l-42.67-56.8L172,67.2h48a8,8,0,0,0,0-16ZM196,36a8,8,0,0,1,8-8h32a8,8,0,0,1,8,8V68a8,8,0,0,1-16,0V55.31L210.66,72.66a8,8,0,0,1-11.32-11.32L216,44H204A8,8,0,0,1,196,36Z"/>
        </svg>
        {t("browse.keyword.shuffle")}
      </button>
    </div>
    <div class="searchGrid" bind:this={pop_resultsEl}>
      {#each pop_renderedResults as m (`${m.extensionId}-${m.sourceEntryId}`)}
        <button class="srchCard" onclick={() => onPreview(m)}>
          <div class="srchCoverWrap">
            <Thumbnail src={resolvedCover(m.id, m.thumbnailUrl)} fallbackSrc={m.metadata?.coverUrl} alt={m.title} class="cover" priority={m._priority} id={m.id} contentType={m.contentType} onload={kwRecordFirstCover} />
            <div class="srchGradient"></div>
            {#if isInLibrary(m)}<span class="inLibBadge">{t("browse.common.saved")}</span>{/if}
            <div class="srchFooter">
              <p class="srchTitle">{m.title}</p>
              {#if m.sourceName || m.source?.displayName}<p class="srchSource">{m.sourceName ?? m.source?.displayName}</p>{/if}
            </div>
          </div>
        </button>
      {/each}
      {#if popularLoading}
        {#each Array(12) as _, i (i)}<div class="skCard"><div class="skeleton skCover"></div></div>{/each}
      {/if}
      {#if pop_renderCount < popularResults.length}
        <div bind:this={pop_renderSentinel} class="kw-sentinel" aria-hidden="true"></div>
      {/if}
      {#if !popularExhausted}<div bind:this={kw_sentinel} class="kw-sentinel" aria-hidden="true"></div>{/if}
    </div>
  {:else}
    <div class="empty">
      <svg width="36" height="36" viewBox="0 0 256 256" fill="currentColor" class="emptyIcon" aria-hidden="true">
        <path d="M229.66,218.34l-50.07-50.07a88,88,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.31ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/>
      </svg>
      <p class="emptyText">{t("browse.keyword.emptyTitle")}</p>
      <p class="emptyHint">
        {#if allSources.length > 0 && kw_enabledPopularSourceCount === 0}
          {t("browse.keyword.noPopularSources")}
        {:else if hasMultipleLangs}
          {t("browse.keyword.sourcesAndLanguages", { sources: t("browse.keyword.sourceCount", { count: kw_visibleCount }), languages: t("browse.keyword.languageCount", { count: kw_selectedLangs.size }) })}
        {:else}
          {t("browse.keyword.sourceCount", { count: kw_visibleCount })}
        {/if}
      </p>
      {#if !popularExhausted}
        <button class="popularRetryButton" type="button" onclick={onPopularLoadMore}>{t("browse.common.loadMore")}</button>
      {/if}
    </div>
  {/if}
{:else if kw_pending}
  <div class="searchGrid">
    {#each Array(12) as _, i (i)}<div class="skCard"><div class="skeleton skCover"></div></div>{/each}
  </div>
{:else if kw_results.length > 0}
  <div class="searchHeader">
    <span class="searchLabel">{t("browse.keyword.resultsFor", { count: kw_resultCount, query: kw_localQuery.trim() })}</span>
    <button
      class="sourceVisibilityToggle"
      type="button"
      aria-pressed={kw_showOnlyResults}
      onclick={() => (kw_showOnlyResults = !kw_showOnlyResults)}
    >
      {kw_showOnlyResults ? t("browse.keyword.showAllSources") : t("browse.keyword.onlyWithResults")}
    </button>
  </div>
  {#if kw_anyLoading}
    <div class="keywordSearchStatus" role="status" aria-live="polite">
      <span>{t("browse.keyword.searchProgress", { completed: kw_sourceStatus.completed, total: kw_sourceStatus.total })}</span>
      {#if kw_sourceStatus.failed > 0}
        <span class:keywordSearchFailure={!kw_hasResults}>{t("browse.keyword.partialSearchResults", { count: kw_sourceStatus.failed })}</span>
      {/if}
    </div>
  {:else if kw_sourceStatus.failed > 0}
    <div class="keywordSearchStatus" role="status">
      <span class:keywordSearchFailure={!kw_hasResults}>
        {kw_hasResults
          ? t("browse.keyword.partialSearchResults", { count: kw_sourceStatus.failed })
          : t("browse.keyword.failedSearchSources", { count: kw_sourceStatus.failed })}
      </span>
      {#if kw_showOnlyResults}
        <button type="button" onclick={() => (kw_showOnlyResults = false)}>{t("browse.keyword.showFailedSources")}</button>
      {/if}
    </div>
  {/if}
  {#if kw_renderedGroups.length > 0}
    <div class="groupedSearchResults" bind:this={kw_resultsEl}>
      {#each kw_renderedGroups as group (group.source.id)}
        <section class="sourceResultGroup">
          <button class="sourceGroupHeader" onclick={() => onOpenSource(group.source, kw_localQuery.trim())}>
            <ExtensionIcon src={group.source.iconUrl} alt="" size={20} />
            <span class="sourceGroupIdentity">
              <strong>{group.source.displayName}</strong>
              <small>{langBadge(group.source.lang)} · {t("browse.keyword.sourceResults", { count: group.mangas.length })}</small>
            </span>
            <span class="sourceGroupOpen">{t("browse.keyword.openSourceSearch")} →</span>
          </button>
          {#if group.rendered.length > 0}
            <div
              class="sourceGroupGrid"
              role="region"
              tabindex="0"
              aria-label={t("browse.keyword.sourceRailLabel", { source: group.source.displayName })}
              onpointerdown={sourceRailPointerDown}
              onpointermove={sourceRailPointerMove}
              onpointerup={sourceRailPointerUp}
              onpointercancel={(event) => sourceRailPointerUp(event, false)}
            >
              {#each group.rendered as m (`${m.extensionId}-${m.sourceEntryId}`)}
                <button class="srchCard" onclick={(event) => sourceRailCardClick(event, m)}>
                  <div class="srchCoverWrap">
                    <Thumbnail src={resolvedCover(m.id, m.thumbnailUrl)} fallbackSrc={m.metadata?.coverUrl} alt={m.title} class="cover" priority={m._priority} id={m.id} contentType={m.contentType} onload={kwRecordFirstCover} />
                    <div class="srchGradient"></div>
                    {#if isInLibrary(m)}<span class="inLibBadge">{t("browse.common.saved")}</span>{/if}
                    <div class="srchFooter">
                      <p class="srchTitle">{m.title}</p>
                      {#if m.extensionId && m.sourceEntryId}
                        <ChapterCompleteness
                          extensionId={m.extensionId}
                          sourceEntryId={m.sourceEntryId}
                          chapterCount={m.chapters?.totalCount}
                          variant="overlay"
                          eager={migrationMode}
                        />
                      {/if}
                    </div>
                  </div>
                </button>
              {/each}
              {#if group.mangas.length > kwRenderCount(group.source.id)}
                <div
                  class="sourceRailSentinel"
                  aria-hidden="true"
                  use:observeKeywordGroup={{
                    sourceId: group.source.id,
                    renderCount: kwRenderCount(group.source.id),
                    availableCount: group.mangas.length,
                  }}
                ></div>
              {/if}
            </div>
          {/if}
          {#if group.error}
            <div class="sourceGroupError">
              <span>{group.error}</span>
              <button onclick={() => kwDoSearch(kw_localQuery)}>{t("common.retry")}</button>
            </div>
          {:else if group.loading}
            <div class="sourceGroupLoading">{t("common.loading")}</div>
          {:else if group.mangas.length === 0}
            <div class="sourceNoResults">{t("browse.keyword.sourceNoResults")}</div>
          {/if}
        </section>
      {/each}
      {#if kw_anyLoading || kw_loadingMore}
        <div class="searchGridLoading">
          {#each Array(6) as _, i (i)}<div class="skCard"><div class="skeleton skCover"></div></div>{/each}
        </div>
      {/if}
      <div bind:this={kw_sentinel} class="kw-sentinel" aria-hidden="true"></div>
    </div>
  {:else if kw_anyLoading}
    <div class="searchGrid">
      {#each Array(12) as _, i (i)}<div class="skCard"><div class="skeleton skCover"></div></div>{/each}
    </div>
  {:else if kw_allDone && !kw_hasResults}
    <div class="empty">
      <svg width="36" height="36" viewBox="0 0 256 256" fill="currentColor" class="emptyIcon" aria-hidden="true">
        <path d="M229.66,218.34a8,8,0,0,0-11.32-11.31L40,112a72,72,0,1,1 72-72A72.08,72.08,0,0,0 40,112Z"/>
      </svg>
      <p class="emptyText">{t("browse.keyword.noResults", { query: kw_localQuery.trim() })}</p>
      <p class="emptyHint">{t("browse.keyword.noResultsHint")}</p>
    </div>
  {/if}
{:else if kw_anyLoading}
  <div class="searchGrid">
    {#each Array(12) as _, i (i)}<div class="skCard"><div class="skeleton skCover"></div></div>{/each}
  </div>
{:else if kw_allDone && !kw_hasResults}
  <div class="empty">
    <svg width="36" height="36" viewBox="0 0 256 256" fill="currentColor" class="emptyIcon" aria-hidden="true">
      <path d="M229.66,218.34a8,8,0,0,0-11.32-11.31L40,112a72,72,0,1,1 72-72A72.08,72.08,0,0,1 40,112Z"/>
    </svg>
    <p class="emptyText">{t("browse.keyword.noResults", { query: kw_localQuery.trim() })}</p>
    <p class="emptyHint">{t("browse.keyword.noResultsHint")}</p>
  </div>
{/if}

<style>
  .kw-sentinel   { grid-column: 1 / -1; height: 1px; }
  .sourceRailSentinel { flex: 0 0 1px; width: 1px; min-width: 1px; height: 1px; align-self: center; pointer-events: none; }
  .keywordBar    { padding: var(--sp-3) var(--sp-4) var(--sp-2); flex-shrink: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
  .migration-search-banner { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding: 8px 10px; border: 1px solid var(--accent-dim); border-radius: var(--radius-md); background: var(--accent-muted); }
  .migration-search-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .migration-search-copy strong { color: var(--accent-fg); font-size: var(--text-xs); font-weight: var(--weight-semibold); }
  .migration-search-copy span { color: var(--text-muted); font-size: var(--text-2xs); }
  .migration-search-banner button { flex-shrink: 0; padding: 5px 8px; border: 1px solid var(--accent-dim); border-radius: var(--radius-sm); background: transparent; color: var(--accent-fg); font: inherit; font-size: var(--text-2xs); cursor: pointer; }
  .migration-search-banner button:hover { background: var(--accent-dim); }
  .searchBar     { display: flex; align-items: center; gap: var(--sp-2); background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-lg); padding: var(--sp-2) var(--sp-3); transition: border-color var(--t-base); }
  .searchBar:focus-within { border-color: var(--border-strong); }
  .recentSearches { display: flex; flex-direction: column; gap: var(--sp-1); padding: 2px 1px var(--sp-1); }
  .recentSearchesHeader { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); }
  .recentSearchesTitle { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); text-transform: uppercase; }
  .recentSearchesClear { border: 0; background: none; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); cursor: pointer; }
  .recentSearchesClear:hover { color: var(--accent-fg); }
  .recentSearchesList { display: flex; flex-wrap: wrap; gap: 5px; }
  .recentSearchChip { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 8px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); font-size: var(--text-2xs); cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .recentSearchChip:hover { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .searchIcon    { color: var(--text-faint); flex-shrink: 0; }
  .searchInput   { flex: 1; background: none; border: none; outline: none; font-size: var(--text-sm); color: var(--text-primary); min-width: 0; }
  .searchInput::placeholder { color: var(--text-faint); }
  .clearBtn      { color: var(--text-faint); font-size: 16px; line-height: 1; background: none; border: none; cursor: pointer; padding: 2px; transition: color var(--t-base); }
  .clearBtn:hover { color: var(--text-muted); }
  .advancedBtn   { display: flex; align-items: center; padding: 4px; border-radius: var(--radius-sm); border: 1px solid transparent; background: none; color: var(--text-faint); cursor: pointer; transition: color var(--t-base), background var(--t-base), border-color var(--t-base); }
  .advancedBtn:hover { color: var(--text-muted); background: var(--bg-overlay); }
  .advancedBtnActive { color: var(--accent-fg); background: var(--accent-muted); border-color: var(--accent-dim); }
  .advancedPanel { background: var(--bg-surface); border: 1px solid var(--border-dim); border-radius: var(--radius-lg); padding: var(--sp-3); display: flex; flex-direction: column; gap: var(--sp-2); max-height: 48vh; overflow-y: auto; }
  .langPriorityRow { display: flex; align-items: center; gap: 3px; }
  .priorityArrow { width: 20px; height: 22px; padding: 0; color: var(--text-faint); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: none; cursor: pointer; }
  .priorityArrow:disabled { opacity: .25; cursor: default; }
  .sourceSelectionList { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 4px 10px; max-height: 160px; overflow-y: auto; }
  .sourceSelectionRow { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--text-muted); font-size: var(--text-xs); cursor: pointer; }
  .sourceSelectionRow input { flex: 0 0 auto; accent-color: var(--accent); }
  .sourceSelectionRow span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
  .sourceSelectionRow small { color: var(--text-faint); font-size: 9px; }
  .advancedDescription { margin: -2px 0 2px; color: var(--text-faint); font-size: var(--text-2xs); line-height: 1.4; }
  .advancedHeader { display: flex; align-items: center; justify-content: space-between; }
  .advancedTitle { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-muted); letter-spacing: var(--tracking-wide); }
  .advancedActions { display: flex; gap: var(--sp-2); }
  .advancedLink  { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--accent-fg); background: none; border: none; cursor: pointer; padding: 0; transition: opacity var(--t-base); }
  .advancedLink:hover { opacity: 0.75; }
  .langGrid      { display: flex; flex-wrap: wrap; gap: var(--sp-1); }
  .langChip      { padding: 3px 8px; border-radius: var(--radius-md); border: 1px solid var(--border-dim); background: none; font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--text-faint); cursor: pointer; transition: color var(--t-base), background var(--t-base), border-color var(--t-base); }
  .langChip:hover { color: var(--text-muted); background: var(--bg-raised); }
  .langChipActive { color: var(--accent-fg); background: var(--accent-muted); border-color: var(--accent-dim); }
  .advancedDivider { height: 1px; background: var(--border-dim); }
  .advancedFooter { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); }
  .searchHeader  { display: flex; align-items: center; justify-content: space-between; padding: var(--sp-3) var(--sp-4) var(--sp-1); flex-shrink: 0; }
  .searchLabel   { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .sourceVisibilityToggle { border: 1px solid var(--border-dim); border-radius: var(--radius-md); padding: 4px 8px; background: var(--bg-raised); color: var(--accent-fg); font-family: var(--font-ui); font-size: var(--text-2xs); cursor: pointer; }
  .keywordSearchStatus { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 10px; padding: 5px var(--sp-4) 2px; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); }
  .keywordSearchFailure { color: var(--color-error); }
  .keywordSearchStatus button { padding: 0; border: 0; background: none; color: var(--accent-fg); font: inherit; cursor: pointer; }
  .keywordSearchStatus button:hover { text-decoration: underline; }
  .sourceVisibilityToggle:hover { border-color: var(--accent-dim); background: var(--accent-muted); }
  .sourceNoResults { padding: 7px 0 2px; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-xs); }
  .popularShuffleButton { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .popularShuffleButton:hover { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .searchGrid    { display: grid; grid-template-columns: repeat(auto-fill, minmax(clamp(90px, 11vw, 130px), 1fr)); gap: var(--sp-2); padding: var(--sp-2) var(--sp-4) var(--sp-6); overflow-y: auto; flex: 1; align-content: start; }
  .groupedSearchResults { flex: 1; min-width: 0; width: 100%; overflow-y: auto; padding: 0 var(--sp-4) var(--sp-6); }
  .sourceResultGroup { min-width: 0; width: 100%; padding: var(--sp-3) 0 var(--sp-4); border-bottom: 1px solid var(--border-dim); }
  .sourceGroupHeader { display: flex; align-items: center; gap: var(--sp-2); width: 100%; padding: 5px 0 9px; background: none; border: 0; text-align: left; cursor: pointer; }
  .sourceGroupIdentity { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
  .sourceGroupIdentity strong { color: var(--text-secondary); font-family: var(--font-ui); font-size: var(--text-sm); font-weight: var(--weight-medium); }
  .sourceGroupIdentity small { color: var(--text-faint); font-size: 10px; }
  .sourceGroupOpen { color: var(--accent-fg); font-size: var(--text-xs); opacity: .75; }
  .sourceGroupHeader:hover .sourceGroupOpen { opacity: 1; }
  .sourceGroupGrid {
    display: flex;
    width: 100%; min-width: 0; box-sizing: border-box;
    cursor: grab; user-select: none; touch-action: pan-y;
    align-items: stretch;
    gap: var(--sp-2);
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: var(--sp-2);
    overscroll-behavior-inline: contain;
    scroll-snap-type: x proximity;
    scrollbar-width: thin;
  }
  .sourceGroupGridDragging { cursor: grabbing; scroll-snap-type: none; }
  .sourceGroupGrid .srchCard { user-select: none; -webkit-user-drag: none; }
  .sourceGroupGrid .srchCard {
    flex: 0 0 clamp(90px, 11vw, 130px);
    width: clamp(90px, 11vw, 130px);
    scroll-snap-align: start;
  }
  .sourceGroupError { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); padding: 8px 0; color: var(--color-error); font-size: var(--text-xs); }
  .sourceGroupError button { border: 0; background: none; color: var(--accent-fg); cursor: pointer; }
  .sourceGroupLoading { padding: 8px 0; color: var(--text-faint); font-size: var(--text-xs); }
  .searchGridLoading { display: grid; grid-template-columns: repeat(auto-fill, minmax(70px, 100px)); gap: var(--sp-2); padding: var(--sp-2) 0; }
  .srchCard      { background: none; border: none; padding: 0; cursor: pointer; text-align: left; contain: layout style paint; }
  .srchCard:hover .srchCoverWrap { filter: brightness(1.08) saturate(1.05); }
  .srchCoverWrap { position: relative; aspect-ratio: 2/3; border-radius: var(--radius-md); clip-path: inset(0 round var(--radius-md)); background: var(--bg-raised); border: 1px solid var(--border-dim); transition: filter var(--t-base); }
  .srchGradient  { position: absolute; inset: 0; z-index: 1; background: linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.15) 50%, transparent 72%); pointer-events: none; }
  .srchFooter    { position: absolute; bottom: 0; left: 0; right: 0; z-index: 2; padding: var(--sp-2); pointer-events: none; }
  .srchTitle     { font-size: var(--text-xs); font-weight: var(--weight-medium); color: rgba(255,255,255,0.92); line-height: var(--leading-snug); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-shadow: 0 1px 4px rgba(0,0,0,0.7); }
  .srchSource    { font-family: var(--font-ui); font-size: 9px; color: rgba(255,255,255,0.45); letter-spacing: var(--tracking-wide); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .inLibBadge    { position: absolute; top: var(--sp-2); left: var(--sp-2); z-index: 2; font-family: var(--font-ui); font-size: 9px; letter-spacing: var(--tracking-wide); background: var(--accent-muted); color: var(--accent-fg); border: 1px solid var(--accent-dim); border-radius: var(--radius-sm); padding: 1px 5px; }
  .skCard        { display: flex; flex-direction: column; gap: var(--sp-2); flex-shrink: 0; width: 100%; }
  .skeleton      { position: relative; overflow: hidden; border-radius: var(--radius-sm); background: var(--bg-raised); }
  .skeleton::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--bg-overlay, color-mix(in srgb, var(--bg-raised) 80%, var(--text-primary) 6%)), transparent); transform: translateX(-100%); animation: gpu-shimmer 1.6s ease-in-out infinite; }
  .skCover       { aspect-ratio: 2 / 3; width: 100%; border-radius: var(--radius-md); }
  .empty         { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-2); padding: var(--sp-8); }
  .emptyIcon     { color: var(--text-faint); opacity: 0.5; }
  .emptyText     { font-size: var(--text-sm); color: var(--text-muted); font-weight: var(--weight-medium); margin: 0; }
  .emptyHint     { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); margin: 0; }
  .popularRetryButton { margin-top: var(--sp-2); padding: 6px 14px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .popularRetryButton:hover { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  @keyframes anim-spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
  .anim-spin     { animation: anim-spin 0.8s linear infinite; }
</style>
