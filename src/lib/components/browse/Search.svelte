<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { page }               from "$app/state";
  import { goto }               from "$app/navigation";
  import { tsunagu }            from "#lib/server-adapters/tsunagu/index.ts";
import { loadInstalledExtensions } from "#lib/state/installedExtensions.svelte.ts";
  import { settingsState }      from "#lib/state/settings.svelte.ts";
  import { seriesHref, seriesState } from "#lib/state/series.svelte.ts";
  import { titleSimilarity } from "#lib/core/titles.ts";
  import { mergeSourceMigrationCandidates } from "#lib/components/extensions/lib/sourceMigrationCandidates.ts";
  import { sourceMigrationTaskKey } from "#lib/components/extensions/lib/sourceMigrationDraft.ts";
  import { baseUrl } from "#lib/server-adapters/tsunagu/gql.ts";
  import { saveSourceMigrationPersistence } from "#lib/core/persistence/sourceMigration.ts";
  import { toCachedManga, toBrowseManga, toSource, runConcurrent, takeFairSourceTasks, type CachedManga, coverFirst } from "#lib/components/browse/lib/searchFilter.ts";
  import type { Manga, Source } from "#lib/types/index.ts";
  import { normalizeTitle }     from "#lib/core/titles.ts";
  import { POPULAR_SOURCE_BATCH_SIZE, createPopularPageStates, getPopularNextPage, hasPopularPagesRemaining, interleavePopularPreviewResults, interleavePopularResults, recordPopularPageCheckpoint } from "#lib/components/browse/lib/popularPagination.ts";
  import { readPopularResultsSnapshot, savePopularResultsSnapshot, clearPopularResultsSnapshot } from "#lib/components/browse/lib/searchTabSessions.ts";
  import { batchMigrationSearchScope, clearKeywordSearchSnapshot, migrationSearchScope } from "#lib/components/browse/lib/keywordSearchSession.ts";
  import { filterEnabledSources, filterSourcesByGlobalLanguages, normalizeGlobalSourceLanguageSettings, orderSourcesByGlobalLanguage } from "#lib/components/browse/lib/sourceParticipation.ts";
  import { t } from "#lib/i18n/index.svelte.ts";
  import { startPerformanceSpan, type PerformanceSampleStatus } from "#lib/core/performance/performanceMetrics.ts";
  import { popularCoverPriority } from "#lib/components/browse/lib/keywordSearchPolicy.ts";
  import { createActivityGate } from "#lib/components/browse/lib/activityGate.ts";

  import KeywordTab from "#lib/components/browse/KeywordTab.svelte";
  import TagTab     from "#lib/components/browse/TagTab.svelte";
  import SourceTab  from "#lib/components/browse/SourceTab.svelte";

  interface Props {
    initialTab?:          "keyword" | "tag" | "source";
    preselectedSourceId?: string;
  }
  let { initialTab, preselectedSourceId }: Props = $props();

  const anims = $derived(settingsState.settings.qolAnimations ?? true);

  type SearchTab = "keyword" | "tag" | "source";

  const urlTab   = $derived((page.url.searchParams.get("tab") as SearchTab | null) ?? initialTab ?? "keyword");
  const urlQuery = $derived(page.url.searchParams.get("q") ?? "");
  const urlSourceId = $derived(page.url.searchParams.get("source") ?? preselectedSourceId ?? "");
  const migrationSession = $derived(
    seriesState.migrationSession?.mode === "switch" ? seriesState.migrationSession : null
  );
  const batchMigrationSession = $derived(
    seriesState.batchMigrationSearchSession?.stage === "search" ? seriesState.batchMigrationSearchSession : null
  );
  const activeBatchTitle = $derived(
    batchMigrationSession?.manga[batchMigrationSession.currentIndex] ?? null
  );
  const migrationMode = $derived(!!batchMigrationSession || (!!migrationSession && migrationSession.stage !== "confirm"));
  const searchScope = $derived(
    migrationSession
      ? migrationSearchScope(migrationSession)
      : batchMigrationSession && activeBatchTitle
        ? batchMigrationSearchScope(batchMigrationSession.sourceId, activeBatchTitle.id)
        : "global"
  );
  const migrationSourceChapterCount = $derived(
    migrationSession
      ? (migrationSession.sourceChapterCount ?? seriesState.chaptersFor(migrationSession.sourceMediaId).length)
      : activeBatchTitle
        ? seriesState.chaptersFor(activeBatchTitle.id).length
        : 0
  );
  const migrationSourceTitle = $derived(batchMigrationSession ? activeBatchTitle?.title ?? "" : migrationSession?.query ?? "");
  const migrationSourceId = $derived(migrationSession?.sourceExtensionId ?? batchMigrationSession?.sourceId ?? null);

  function setTab(next: SearchTab) {
    if (batchMigrationSession && next !== "keyword") return;
    const u = new URL(page.url.href);
    u.searchParams.set("tab", next);
    if (next !== "source") u.searchParams.delete("source");
    goto(u.toString(), { replace: true, reset: false });
  }

  function openSourceSearch(source: Source, query: string) {
    const u = new URL(page.url.href);
    u.searchParams.set("tab", "source");
    u.searchParams.set("source", source.id);
    if (query) u.searchParams.set("q", query);
    else u.searchParams.delete("q");
    goto(u.toString(), { replace: false, reset: false });
  }

  function setQuery(next: string) {
    const u = new URL(page.url.href);
    if (next) u.searchParams.set("q", next);
    else u.searchParams.delete("q");
    if (migrationMode && seriesState.migrationSession) {
      seriesState.migrationSession = { ...seriesState.migrationSession, query: next };
    }
    goto(u.toString(), { replace: true, reset: false });
  }

  function openKeywordResult(manga: Manga) {
    if (batchMigrationSession) {
      void selectBatchMigrationCandidate(manga);
      return;
    }
    if (migrationMode && migrationSession && manga.sourceEntryId) {
      const extensionId = manga.extensionId ?? manga.sourceId;
      if (extensionId) {
        seriesState.migrationSession = {
          ...migrationSession,
          stage: "candidate",
          target: {
            mediaId: manga.id,
            extensionId,
            sourceEntryId: manga.sourceEntryId,
            title: manga.title,
            coverUrl: manga.thumbnailUrl || null,
          },
        };
      }
    }
    void goto(seriesHref(manga), { reset: false });
  }

  function completedBatchTaskKeys(session: NonNullable<typeof seriesState.batchMigrationSearchSession>): string[] {
    return session.manga.flatMap(item =>
      session.draft.selectedTargetIds.map(targetId => sourceMigrationTaskKey(item.id, targetId)),
    );
  }

  function nextUnreviewedBatchIndex(
    session: NonNullable<typeof seriesState.batchMigrationSearchSession>,
    startAt: number,
  ): number {
    for (let index = Math.max(0, startAt); index < session.manga.length; index++) {
      const entry = session.draft.entries.find(item => item.mediaId === session.manga[index].id);
      if (!entry || (!entry.excluded && !entry.selectedExternalId)) return index;
    }
    return session.manga.length;
  }

  async function persistBatchMigrationDraft(
    session: NonNullable<typeof seriesState.batchMigrationSearchSession>,
    draft: NonNullable<typeof seriesState.batchMigrationSearchSession>["draft"],
  ): Promise<void> {
    await saveSourceMigrationPersistence(baseUrl(), draft, null);
  }

  async function returnBatchMigrationToReview() {
    const session = seriesState.batchMigrationSearchSession;
    if (!session || session.stage !== "search") return;
    const draft = {
      ...session.draft,
      phase: "review" as const,
      completedTaskKeys: completedBatchTaskKeys(session),
    };
    await persistBatchMigrationDraft(session, draft);
    seriesState.batchMigrationSearchSession = {
      ...session,
      stage: "return",
      currentIndex: session.manga.length,
      draft,
    };
    await goto("/extensions", { replaceState: true, reset: false });
  }

  async function advanceBatchMigration(
    session: NonNullable<typeof seriesState.batchMigrationSearchSession>,
    draft: NonNullable<typeof seriesState.batchMigrationSearchSession>["draft"],
    nextIndex: number,
  ) {
    const nextSession = {
      ...session,
      draft,
      currentIndex: nextIndex,
      stage: nextIndex >= session.manga.length ? "return" as const : "search" as const,
    };
    await persistBatchMigrationDraft(session, draft);
    seriesState.batchMigrationSearchSession = nextSession;
    if (nextSession.stage === "return") {
      await goto("/extensions", { replaceState: true, reset: false });
    } else {
      await goto(`/browse?tab=keyword&q=${encodeURIComponent(nextSession.manga[nextIndex].title)}`, {
        replaceState: true,
        reset: false,
      });
    }
  }

  async function skipBatchMigrationTitle() {
    const session = seriesState.batchMigrationSearchSession;
    const current = activeBatchTitle;
    if (!session || session.stage !== "search" || !current) return;
    const draft = {
      ...session.draft,
      phase: "review" as const,
      completedTaskKeys: completedBatchTaskKeys(session),
      entries: session.draft.entries.map(entry => entry.mediaId === current.id
        ? {
            ...entry,
            selectedSourceId: null,
            selectedExternalId: null,
            manualSelection: false,
            excluded: true,
          }
        : entry),
    };
    const nextIndex = nextUnreviewedBatchIndex({ ...session, draft }, session.currentIndex + 1);
    await advanceBatchMigration(session, draft, nextIndex);
  }

  async function selectBatchMigrationCandidate(manga: Manga) {
    const session = seriesState.batchMigrationSearchSession;
    const current = activeBatchTitle;
    if (!session || session.stage !== "search" || !current || !manga.sourceEntryId) return;
    const sourceId = manga.extensionId ?? manga.sourceId;
    const source = allSources.find(item => item.id === sourceId);
    if (!source || !session.draft.selectedTargetIds.includes(source.id)) return;
    const existing = session.draft.entries.find(entry => entry.mediaId === current.id);
    if (!existing) return;

    const candidate = {
      manga: { ...manga },
      similarity: titleSimilarity(current.title, manga.title),
      source: { ...source },
    };
    const options = mergeSourceMigrationCandidates(existing.options, [candidate]);
    const draft = {
      ...session.draft,
      phase: "review" as const,
      completedTaskKeys: completedBatchTaskKeys(session),
      entries: session.draft.entries.map(entry => entry.mediaId === current.id
        ? {
            ...entry,
            options,
            selectedSourceId: source.id,
            selectedExternalId: manga.sourceEntryId!,
            manualSelection: true,
            excluded: false,
          }
        : entry),
    };
    const nextIndex = nextUnreviewedBatchIndex({ ...session, draft }, session.currentIndex + 1);
    await advanceBatchMigration(session, draft, nextIndex);
  }

  function cancelMigrationSearch() {
    if (batchMigrationSession) {
      void returnBatchMigrationToReview();
      return;
    }
    const session = migrationSession;
    if (!session) return;
    seriesState.migrationSession = null;
    void goto(seriesHref({
      id: session.sourceMediaId,
      extensionId: session.sourceExtensionId,
      sourceEntryId: session.sourceEntryId,
    }), { replaceState: true, reset: false }).then(() => {
      clearKeywordSearchSnapshot(migrationSearchScope(session));
    });
  }

  let pendingPrefill = $state("");

  let tabsEl       = $state<HTMLDivElement | undefined>(undefined);
  let tabIndicator = $state({ left: 0, width: 0 });

  function updateIndicator() {
    if (!tabsEl) return;
    const active = tabsEl.querySelector<HTMLElement>(".tab.tabActive");
    if (!active) return;
    tabIndicator = { left: active.offsetLeft, width: active.offsetWidth };
  }

  $effect(() => { urlTab; if (anims) requestAnimationFrame(() => requestAnimationFrame(updateIndicator)); });

  const SEARCH_PAGES        = 3;
  const SEARCH_BATCH        = POPULAR_SOURCE_BATCH_SIZE;
  const POPULAR_CACHE_PAGES = 3;

  let allSourcesRaw:  Source[] = $state([]);
  let localSource:   Source | null = $state(null);
  let loadingSources             = $state(false);

  const contentTypeFilter = $derived(settingsState.settings.contentTypeFilter ?? "all");
  const globalSourceLanguages = $derived(normalizeGlobalSourceLanguageSettings(
    settingsState.settings.enabledExtensionLangs,
    settingsState.settings.extensionLanguageOrder,
  ));
  const allSources = $derived(orderSourcesByGlobalLanguage(
    filterSourcesByGlobalLanguages(
      allSourcesRaw.filter((s) =>
        (!migrationSourceId || s.id !== migrationSourceId) &&
        (!batchMigrationSession || batchMigrationSession.draft.selectedTargetIds.includes(s.id)) &&
        ((migrationSession?.contentType ?? batchMigrationSession?.contentType)
          ? s.contentType === (migrationSession?.contentType ?? batchMigrationSession?.contentType)
          : s.contentType !== "ANIME" && (contentTypeFilter === "all" || s.contentType === contentTypeFilter))
      ),
      globalSourceLanguages.enabledExtensionLangs,
    ),
    globalSourceLanguages.extensionLanguageOrder,
  ));
  const popularSources = $derived(
    filterEnabledSources(allSources, settingsState.settings.disabledPopularSourceIds)
  );

  const restoredPopularSession = urlTab === "keyword" && !urlQuery.trim()
    ? readPopularResultsSnapshot()
    : null;
  let popular_restoring = restoredPopularSession !== null;

  const availableLangs   = $derived(globalSourceLanguages.extensionLanguageOrder.filter((lang) => allSources.some((source) => source.lang === lang)));
  const hasMultipleLangs = $derived(availableLangs.length > 1);

  let sourcesAbort: AbortController | null = null;

  $effect(() => {
    sourcesAbort?.abort();
    const ctrl = new AbortController();
    sourcesAbort = ctrl;
    loadingSources = true;
    loadInstalledExtensions()
      .then((exts) => {
        if (ctrl.signal.aborted) return;
        localSource = {
          id:             "__local__",
          name:           "Local source",
          lang:           "local",
          displayName:    t("browse.search.localSource"),
          iconUrl:        "",
          isNsfw:         false,
          isConfigurable: false,
          supportsLatest: false,
          contentType:    "MANGA",
        };
        allSourcesRaw = exts.map(toSource);
      })
      .catch(console.error)
      .finally(() => { if (!ctrl.signal.aborted) loadingSources = false; });
    return () => { ctrl.abort(); };
  });

  let popular_raw:          Manga[] = $state(restoredPopularSession?.results ?? []);
  let popular_loading                  = $state(false);
  let popular_exhausted                = $state(restoredPopularSession?.exhausted ?? false);
  let popular_abortCtrl: AbortController | null = null;
  let popular_sourcePool:   Source[] = restoredPopularSession?.sourcePool ?? [];
  let popular_sourceCursor             = restoredPopularSession?.sourceCursor ?? 0;
  const popular_nextPageBySource = new Map<string, number>(restoredPopularSession?.nextPageBySource ?? []);
  const popular_pendingItemsBySource = new Map<string, Manga[]>(restoredPopularSession?.pendingItemsBySource ?? []);
  const popular_pageCountBySource = new Map<string, number>(restoredPopularSession?.pageCountBySource ?? []);
  let popular_seenIds = new Set(popular_raw.map((manga) => manga.id));
  let popular_seenTitles = new Set(popular_raw.map((manga) => normalizeTitle(manga.title)).filter(Boolean));
  let popular_batchInFlight = false;
  let popular_batchStartCursor = popular_sourceCursor;
  let popular_batchStartPages = new Map(popular_nextPageBySource);
  let popularFirstPageFinish: ((status?: PerformanceSampleStatus) => void) | null = null;

  const POPULAR_CEILING = 3000;

  const popular_results = $derived(popular_raw.map((m, i) => ({ ...m, _priority: popularCoverPriority(i) })));

  function popular_push(incoming: Manga[]) {
    const remaining = POPULAR_CEILING - popular_raw.length;
    if (remaining <= 0) return;
    const toAdd: Manga[] = [];
    for (const m of incoming) {
      if (popular_seenIds.has(m.id)) continue;
      const key = normalizeTitle(m.title);
      if (key && popular_seenTitles.has(key)) continue;
      popular_seenIds.add(m.id);
      if (key) popular_seenTitles.add(key);
      toAdd.push(m);
      if (toAdd.length >= remaining) break;
    }
    if (!toAdd.length) return;
    popular_raw = [...popular_raw, ...toAdd];
  }

  async function popular_fanOut(signal: AbortSignal) {
    if (signal.aborted) return;
    popular_batchStartCursor = popular_sourceCursor;
    popular_batchStartPages = new Map(popular_nextPageBySource);
    popular_batchInFlight = true;
    const batch = popular_sourcePool.slice(popular_sourceCursor, popular_sourceCursor + SEARCH_BATCH);
    if (!batch.length) {
      popular_sourceCursor = popular_sourcePool.length;
      popular_batchInFlight = false;
      return;
    }

    const failedSourceIds = new Set<string>();
    for (let request = 0; request < SEARCH_PAGES; request++) {
      if (signal.aborted || popular_raw.length >= POPULAR_CEILING) break;
      const resultsBySource = new Map<string, Manga[]>();

      // Use one bounded worker pool for the whole source batch. The old
      // sequential groups of four left idle workers waiting for the slowest
      // source in each group before starting the next four.
      await runConcurrent(batch, async (src) => {
        if (signal.aborted || popular_raw.length >= POPULAR_CEILING || failedSourceIds.has(src.id)) return;
        if ((popular_pageCountBySource.get(src.id) ?? 0) >= SEARCH_PAGES) return;
        const page = getPopularNextPage(popular_nextPageBySource, src.id);
        if (!page) return;

        const finishSource = startPerformanceSpan(`browse.popular.source:${src.displayName}`);
        let sourceStatus: PerformanceSampleStatus = "success";
        try {
          const result = await tsunagu.popularManga(src.id, page, signal);
          if (signal.aborted) { sourceStatus = "cancelled"; return; }
          const items = result.results.map((r) => toBrowseManga(r, src.id, undefined, src.contentType));
          resultsBySource.set(src.id, items);
          // Commit each completed source page immediately so navigation only resumes
          // unfinished pages, even when another source in the batch is slow.
          recordPopularPageCheckpoint({
            nextPageBySource: popular_nextPageBySource,
            pageCountBySource: popular_pageCountBySource,
            pendingItemsBySource: popular_pendingItemsBySource,
          }, src.id, page, result.hasNextPage, coverFirst(items));
          popular_batchStartPages = new Map(popular_nextPageBySource);
          sourceStatus = result.results.length > 0 ? "success" : "empty";

          // Publish a small, bounded preview of each completed source page
          // immediately. With four workers this can fill the first few rows
          // without waiting for every source in the 20-source batch.
          popular_push(interleavePopularPreviewResults(batch.map((source) => ({
            sourceId: source.id,
            items: coverFirst(resultsBySource.get(source.id) ?? []),
          }))));
        } catch {
          sourceStatus = signal.aborted ? "cancelled" : "error";
          // Keep the current page for a later load-more attempt, not this same round.
          failedSourceIds.add(src.id);
        } finally {
          finishSource(sourceStatus);
        }
      }, signal);

      if (signal.aborted) return;
      // Merge all remaining results in a stable round-robin order once available.
      popular_push(interleavePopularResults(batch.map((source) => ({
        sourceId: source.id,
        items: coverFirst(resultsBySource.get(source.id) ?? []),
      }))));
      // The entire round is now in the visible results; its pending checkpoint
      // can be dropped while per-source page counts carry progress to next round.
      popular_pendingItemsBySource.clear();
      popular_batchStartPages = new Map(popular_nextPageBySource);

      if (request === 0 && popularFirstPageFinish) {
        const firstPageCount = [...resultsBySource.values()].reduce((sum, items) => sum + items.length, 0);
        const firstPageStatus: PerformanceSampleStatus = firstPageCount > 0
          ? (failedSourceIds.size > 0 ? "partial" : "success")
          : (failedSourceIds.size === batch.length ? "error" : "empty");
        popularFirstPageFinish(firstPageStatus);
        popularFirstPageFinish = null;
      }
    }
    popular_sourceCursor += batch.length;
    popular_batchInFlight = false;
    for (const source of batch) popular_pageCountBySource.delete(source.id);
    popular_pendingItemsBySource.clear();
    popular_batchStartPages = new Map(popular_nextPageBySource);
  }

  async function popular_run(signal: AbortSignal) {
    try {
      while (!signal.aborted && popular_sourceCursor < popular_sourcePool.length) {
        await popular_fanOut(signal);
      }
    } catch {}
    if (signal.aborted) return;
    popular_exhausted = !hasPopularPagesRemaining(popular_nextPageBySource)
      || popular_raw.length >= POPULAR_CEILING;
    popular_loading = false;
  }

  function resetPopularState() {
    popular_abortCtrl?.abort();
    popular_abortCtrl = null;
    popularFirstPageFinish?.("cancelled");
    popularFirstPageFinish = null;
    popular_raw = [];
    popular_sourcePool = [];
    popular_sourceCursor = 0;
    popular_nextPageBySource.clear();
    popular_seenIds.clear();
    popular_seenTitles.clear();
    popular_exhausted = false;
    popular_loading = false;
    popular_batchInFlight = false;
    popular_batchStartCursor = 0;
    popular_batchStartPages = new Map();
    popular_pendingItemsBySource.clear();
    popular_pageCountBySource.clear();
  }

  function popularStart(sources: Source[]) {
    const savedSourceIds = popular_sourcePool.map((source) => source.id);
    const currentSourceIds = sources.map((source) => source.id);
    const sameSourcePool = savedSourceIds.length === currentSourceIds.length &&
      savedSourceIds.every((id, index) => id === currentSourceIds[index]);

    if (popular_restoring) {
      popular_restoring = false;
      if (sameSourcePool && sources.length > 0) {
        // Refresh Source objects but preserve their original order and per-source page cursors.
        popular_sourcePool = sources;
        popular_seenIds = new Set(popular_raw.map((manga) => manga.id));
        popular_seenTitles = new Set(popular_raw.map((manga) => normalizeTitle(manga.title)).filter(Boolean));
        // Restore full results from source pages completed before navigation.
        // The progressive UI may only have exposed their first four items.
        popular_push(interleavePopularResults(popular_sourcePool.map((source) => ({
          sourceId: source.id,
          items: popular_pendingItemsBySource.get(source.id) ?? [],
        }))));
        popular_pendingItemsBySource.clear();
        popular_abortCtrl?.abort();
        const ctrl = new AbortController();
        popular_abortCtrl = ctrl;
        popular_batchInFlight = false;
        popular_batchStartCursor = popular_sourceCursor;
        popular_batchStartPages = new Map(popular_nextPageBySource);
        if (restoredPopularSession?.resumePending) {
          popular_loading = true;
          void popular_run(ctrl.signal);
        } else {
          popular_loading = false;
        }
        return;
      }
    } else if (sameSourcePool && popular_sourcePool.length > 0) {
      // No preference changed; keep the current results and page cursors.
      popular_sourcePool = sources;
      return;
    }

    // A changed source pool invalidates its interleaved results and per-source cursors.
    clearPopularResultsSnapshot();
    resetPopularState();
    popularFirstPageFinish = startPerformanceSpan("browse.popular.first_page");
    if (sources.length === 0) {
      popularFirstPageFinish("empty");
      popularFirstPageFinish = null;
      // Do not leave stale cards or a retry button when every Popular source is disabled.
      popular_exhausted = true;
      return;
    }

    const ctrl = new AbortController();
    popular_abortCtrl = ctrl;
    popular_sourcePool = sources;
    for (const [sourceId, nextPage] of createPopularPageStates(sources.map((source) => source.id))) {
      popular_nextPageBySource.set(sourceId, nextPage);
    }
    popular_batchStartPages = new Map(popular_nextPageBySource);
    popular_loading = true;
    void popular_run(ctrl.signal);
  }

  export function popularLoadMore() {
    if (popular_loading || popular_exhausted) return;
    const ctrl = popular_abortCtrl;
    if (!ctrl || ctrl.signal.aborted) return;
    popular_sourceCursor = 0;
    popular_loading = true;
    popular_run(ctrl.signal);
  }

  export const sourceCache = new Map<string, CachedManga>();
  let sourceCacheReady     = $state(false);
  let sourceCacheLoading   = $state(false);
  let sourceCacheEnriching = $state(false);
  let sourceCacheEnrichErrorCount = $state(0);
  let sourceCacheEnrichRemaining = $state(0);
  let sourceCacheEnrichInFlight = $state(0);
  let sourceCacheRevision = $state(0);
  let sourceCacheAbort: AbortController | null = null;

  // Keep the speculative Popular cache work behind active tag/source searches.
  const SOURCE_CACHE_ENRICH_BATCH_LIMIT = 24;
  const SOURCE_CACHE_BACKGROUND_CONCURRENCY = 2;
  const tagSearchActivityGate = createActivityGate();

  function onInteractiveSearchActivity(active: boolean) {
    if (active) {
      tagSearchActivityGate.begin();
      return;
    }
    if (!tagSearchActivityGate.end()) return;
    const signal = sourceCacheAbort?.signal;
    if (sourceCacheReady && signal && !signal.aborted) void enrichGenres(signal);
  }
  const sourceCacheEnrichQueues = new Map<string, CachedManga[]>();
  const sourceCacheEnrichCursors = new Map<string, number>();
  const sourceCacheEnrichFailed = new Map<string, CachedManga>();

  async function buildSourceCache(sources: Source[], signal: AbortSignal) {
    const tasks: { src: Source; page: number }[] = [];
    for (const src of sources) {
      for (let p = 1; p <= POPULAR_CACHE_PAGES; p++) tasks.push({ src, page: p });
    }
    await runConcurrent(tasks, async ({ src, page: p }) => {
      await tagSearchActivityGate.waitForIdle(signal);
      if (signal.aborted) return;
      try {
        const result = await tsunagu.popularManga(src.id, p, signal);
        if (signal.aborted) return;
        for (const r of result.results) {
          const m = toBrowseManga(r, src.id, undefined, src.contentType);
          if (!sourceCache.has(m.id)) sourceCache.set(m.id, toCachedManga(m as any, src.id));
        }
      } catch (e: any) {
        if (e?.name === "AbortError") return;
      }
    }, signal, SOURCE_CACHE_BACKGROUND_CONCURRENCY);
  }

  function updateSourceCacheEnrichProgress() {
    let remaining = sourceCacheEnrichFailed.size + sourceCacheEnrichInFlight;
    for (const [sourceId, queue] of sourceCacheEnrichQueues) {
      remaining += Math.max(0, queue.length - (sourceCacheEnrichCursors.get(sourceId) ?? 0));
    }
    sourceCacheEnrichErrorCount = sourceCacheEnrichFailed.size;
    sourceCacheEnrichRemaining = remaining;
  }

  function prepareSourceCacheEnrichment() {
    sourceCacheEnrichQueues.clear();
    sourceCacheEnrichCursors.clear();
    sourceCacheEnrichFailed.clear();

    for (const item of sourceCache.values()) {
      if (item.genreEnriched || !item.sourceEntryId) continue;
      const queue = sourceCacheEnrichQueues.get(item.sourceId) ?? [];
      queue.push(item);
      sourceCacheEnrichQueues.set(item.sourceId, queue);
    }

    for (const [sourceId, queue] of sourceCacheEnrichQueues) {
      queue.sort((a, b) => a.title.localeCompare(b.title));
      sourceCacheEnrichCursors.set(sourceId, 0);
    }
    updateSourceCacheEnrichProgress();
  }

  async function enrichGenres(signal: AbortSignal, retryFailures = false) {
    if (signal.aborted || sourceCacheEnriching || tagSearchActivityGate.isActive()) return;
    sourceCacheEnriching = true;
    try {
      let queues: Array<{ sourceId: string; tasks: CachedManga[] }>;

      if (retryFailures && sourceCacheEnrichFailed.size > 0) {
        const failedBySource = new Map<string, CachedManga[]>();
        for (const item of sourceCacheEnrichFailed.values()) {
          const queue = failedBySource.get(item.sourceId) ?? [];
          queue.push(item);
          failedBySource.set(item.sourceId, queue);
        }
        queues = [...failedBySource].map(([sourceId, tasks]) => ({ sourceId, tasks }));
      } else {
        queues = [...sourceCacheEnrichQueues].map(([sourceId, items]) => ({
          sourceId,
          tasks: items.slice(sourceCacheEnrichCursors.get(sourceId) ?? 0),
        }));
      }

      const tasks = takeFairSourceTasks(queues, SOURCE_CACHE_ENRICH_BATCH_LIMIT);
      if (retryFailures) {
        for (const { sourceId, task } of tasks) {
          sourceCacheEnrichFailed.delete(`${sourceId}:${task.id}`);
        }
      } else {
        const selectedPerSource = new Map<string, number>();
        for (const { sourceId } of tasks) {
          selectedPerSource.set(sourceId, (selectedPerSource.get(sourceId) ?? 0) + 1);
        }
        for (const [sourceId, count] of selectedPerSource) {
          sourceCacheEnrichCursors.set(sourceId, (sourceCacheEnrichCursors.get(sourceId) ?? 0) + count);
        }
      }

      sourceCacheEnrichInFlight = tasks.length;
      updateSourceCacheEnrichProgress();
      await runConcurrent(tasks, async ({ sourceId, task }) => {
        await tagSearchActivityGate.waitForIdle(signal);
        if (signal.aborted) {
          sourceCacheEnrichFailed.set(`${sourceId}:${task.id}`, task);
          return;
        }
        try {
          const info = await tsunagu.mangaInfo(sourceId, task.sourceEntryId, false);
          if (signal.aborted) return;
          const current = sourceCache.get(task.id);
          if (!current) return;
          const genres = (info.genres ?? []).map((genre) => genre.trim()).filter(Boolean);
          sourceCache.set(task.id, {
            ...current,
            status: info.status ?? current.status,
            genre: genres,
            lowerGenres: genres.map((genre) => genre.toLocaleLowerCase()),
            genreEnriched: true,
          });
          sourceCacheEnrichFailed.delete(`${sourceId}:${task.id}`);
        } catch (error: any) {
          if (!signal.aborted && error?.name !== "AbortError") {
            sourceCacheEnrichFailed.set(`${sourceId}:${task.id}`, task);
          }
        }
      }, signal, SOURCE_CACHE_BACKGROUND_CONCURRENCY);

      if (!signal.aborted) sourceCacheRevision++;
    } finally {
      if (sourceCacheAbort?.signal === signal) {
        sourceCacheEnrichInFlight = 0;
        sourceCacheEnriching = false;
        updateSourceCacheEnrichProgress();
      }
    }
  }

  function retryGenreEnrichment() {
    const signal = sourceCacheAbort?.signal;
    if (!sourceCacheReady || sourceCacheEnriching || !signal || signal.aborted) return;
    void enrichGenres(signal, sourceCacheEnrichFailed.size > 0);
  }

  function startSourceCacheBuild() {
    if (sourceCacheLoading || sourceCacheReady) return;
    sourceCacheAbort?.abort();
    const ctrl = new AbortController();
    sourceCacheAbort  = ctrl;
    sourceCacheLoading = true;
    sourceCache.clear();
    sourceCacheEnrichQueues.clear();
    sourceCacheEnrichCursors.clear();
    sourceCacheEnrichFailed.clear();
    sourceCacheEnrichRemaining = 0;
    sourceCacheEnrichErrorCount = 0;
    sourceCacheEnrichInFlight = 0;
    buildSourceCache(allSources, ctrl.signal)
      .then(() => {
        if (ctrl.signal.aborted) return;
        sourceCacheReady   = true;
        sourceCacheLoading = false;
        sourceCacheRevision++;
        prepareSourceCacheEnrichment();
        void enrichGenres(ctrl.signal);
      })
      .catch((e) => {
        if (e?.name !== "AbortError") console.error(e);
        sourceCacheLoading = false;
      });
  }

  let previousSourcePoolKey = untrack(() => allSources.map((source) => source.id).join("|"));
  $effect(() => {
    const sourcePoolKey = allSources.map((source) => source.id).join("|");
    if (sourcePoolKey === previousSourcePoolKey) return;
    previousSourcePoolKey = sourcePoolKey;
    untrack(() => {
      // Language and content-type changes produce a different set of source variants.
      // Invalidate Popular cursors and rebuild the tag cache from the same global pool.
      resetPopularState();
      sourceCacheAbort?.abort();
      sourceCache.clear();
      sourceCacheReady   = false;
      sourceCacheLoading = false;
      sourceCacheEnriching = false;
      sourceCacheEnrichErrorCount = 0;
      sourceCacheEnrichRemaining = 0;
      sourceCacheEnrichInFlight = 0;
      sourceCacheEnrichQueues.clear();
      sourceCacheEnrichCursors.clear();
      sourceCacheEnrichFailed.clear();
      sourceCacheRevision++;
    });
  });

  $effect(() => {
    if (page.url.pathname !== "/browse" || loadingSources) return;
    const tab = urlTab;
    const query = urlQuery.trim();
    const sources = allSources;
    const popular = popularSources;
    if (tab !== "keyword" && sources.length === 0) return;
    untrack(() => {
      if (tab === "keyword" && query) {
        // Keyword requests take priority; discard the in-flight Popular batch.
        resetPopularState();
      } else if (tab === "keyword") {
        popularStart(popular);
      } else if (tab === "tag") {
        startSourceCacheBuild();
      }
    });
  });

  onDestroy(() => {
    sourcesAbort?.abort();
    if (urlQuery.trim() === "" && popular_sourcePool.length > 0) {
      const pages = popular_batchInFlight ? popular_batchStartPages : popular_nextPageBySource;
      const cursor = popular_batchInFlight ? popular_batchStartCursor : popular_sourceCursor;
      savePopularResultsSnapshot({
        results: popular_raw,
        sourcePool: popular_sourcePool,
        sourceCursor: cursor,
        nextPageBySource: [...pages.entries()],
        pendingItemsBySource: [...popular_pendingItemsBySource.entries()],
        pageCountBySource: [...popular_pageCountBySource.entries()],
        exhausted: popular_exhausted,
        resumePending: popular_loading,
      });
    } else {
      clearPopularResultsSnapshot();
    }
    popular_abortCtrl?.abort();
    popularFirstPageFinish?.("cancelled");
    popularFirstPageFinish = null;
    sourceCacheAbort?.abort();
  });
</script>

<div class="root">
  <div class="header">
    <span class="heading">{t("common.search")}</span>

    <div class="tabs" class:tabs-anims={anims} bind:this={tabsEl}>
      {#if anims && tabIndicator.width > 0}
        <div class="tab-slide-indicator" style="transform:translateX({tabIndicator.left}px);width:{tabIndicator.width}px" aria-hidden="true"></div>
      {/if}
      <button class="tab" class:tabActive={urlTab === "keyword"} onclick={() => setTab("keyword")}>
        <svg width="11" height="11" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M229.66,218.34l-50.07-50.07a88,88,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.31ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/>
        </svg>
        {t("browse.search.tabKeyword")}
      </button>
      <button class="tab" class:tabActive={urlTab === "tag"} onclick={() => setTab("tag")} disabled={!!batchMigrationSession}>
        <svg width="11" height="11" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M224,104H200l8-48a8,8,0,0,0-15.79-2.67L183.79,104H136l8-48a8,8,0,0,0-15.79-2.67L119.79,104H72a8,8,0,0,0,0,16h45.33L105.6,200H56a8,8,0,0,0,0,16H103l-8,48a8,8,0,0,0,15.79,2.67L119.21,216H168l-8,48a8,8,0,0,0,15.79,2.67L184.21,216H232a8,8,0,0,0,0-16H186.67l11.73-80H224a8,8,0,0,0,0-16Zm-69.33,96H101.6L113.33,120h53.07Z"/>
        </svg>
        {t("browse.search.tabTags")}
      </button>
      <button class="tab" class:tabActive={urlTab === "source"} onclick={() => setTab("source")} disabled={!!batchMigrationSession}>
        <svg width="11" height="11" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"/>
        </svg>
        {t("browse.search.tabSources")}
      </button>
    </div>
  </div>

  {#if batchMigrationSession && activeBatchTitle}
    <div class="batch-migration-toolbar" role="status">
      <div class="batch-migration-copy">
        <strong>{t("shared.migrate.searchingForMigration", { title: activeBatchTitle.title })}</strong>
        <span>{t("extensions.migrate.batchProgress", { current: batchMigrationSession.currentIndex + 1, total: batchMigrationSession.manga.length })}</span>
      </div>
      <div class="batch-migration-actions">
        <button type="button" onclick={skipBatchMigrationTitle}>{t("extensions.migrate.skipGlobalTitle")}</button>
        <button type="button" class="batch-migration-review" onclick={returnBatchMigrationToReview}>{t("extensions.migrate.reviewGlobalMatches")}</button>
      </div>
    </div>
  {/if}

  {#if urlTab === "keyword"}
    {#key searchScope}
    <KeywordTab
      {allSources}
      {availableLangs}
      {hasMultipleLangs}
      {loadingSources}
      {pendingPrefill}
      popularResults={popular_results}
      popularLoading={popular_loading}
      popularExhausted={popular_exhausted}
      onPopularLoadMore={popularLoadMore}
      {sourceCache}
      query={urlQuery}
      onQueryChange={setQuery}
      onPrefillConsumed={() => { pendingPrefill = ""; }}
      onSearchActivity={onInteractiveSearchActivity}
      onPreview={(m) => { seriesState.previewManga = m }}
      searchScope={searchScope}
      migrationMode={migrationMode}
      {migrationSourceTitle}
      migrationSourceChapterCount={migrationSourceChapterCount}
      onCancelMigration={cancelMigrationSearch}
      onOpenDetail={openKeywordResult}
      onOpenSource={openSourceSearch}
    />
    {/key}
  {:else if urlTab === "tag"}
    <TagTab
      {allSources}
      {sourceCache}
      {sourceCacheReady}
      {sourceCacheLoading}
      {sourceCacheEnriching}
      {sourceCacheEnrichErrorCount}
      {sourceCacheEnrichRemaining}
      {sourceCacheRevision}
      onRetryGenreEnrichment={retryGenreEnrichment}
      onSearchActivity={onInteractiveSearchActivity}
      onPreview={(m) => { seriesState.previewManga = m }}
    />
  {:else}
    <SourceTab
      {allSources}
      {loadingSources}
      {localSource}
      preselectedSourceId={urlSourceId || preselectedSourceId}
      preselectedQuery={urlQuery}
      onSearchActivity={onInteractiveSearchActivity}
      onPreview={(m) => { seriesState.previewManga = m }}
    />
  {/if}
</div>

<style>
  .root   { display: flex; flex-direction: column; height: 100%; overflow: hidden; animation: screenIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) both; }
  .header { position: relative; z-index: var(--z-header); display: flex; align-items: center; gap: var(--sp-4); padding: var(--sp-4) var(--sp-6); flex-shrink: 0; border-bottom: 1px solid var(--border-dim); }
  .heading { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); letter-spacing: var(--tracking-wider); text-transform: uppercase; flex-shrink: 0; }
  .tabs { margin-left: auto; display: flex; gap: 2px; background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-md); padding: 2px; position: relative; }
  .tab-slide-indicator { position: absolute; top: 2px; bottom: 2px; left: 0; border-radius: var(--radius-sm); background: var(--accent-muted); border: 1px solid var(--accent-dim); pointer-events: none; z-index: 0; transition: transform 0.22s cubic-bezier(0.16,1,0.3,1), width 0.22s cubic-bezier(0.16,1,0.3,1); }
  .tab { position: relative; z-index: 1; display: flex; align-items: center; gap: 5px; font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); text-transform: uppercase; padding: 4px 10px; border-radius: var(--radius-sm); color: var(--text-faint); white-space: nowrap; transition: background var(--t-base), color var(--t-base); cursor: pointer; border: 1px solid transparent; }
  .tab:hover { color: var(--text-muted); }
  .tab:disabled { opacity: 0.42; cursor: not-allowed; }
  .batch-migration-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding: 9px var(--sp-6); border-bottom: 1px solid var(--border-dim); background: var(--bg-raised); flex-shrink: 0; }
  .batch-migration-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .batch-migration-copy strong { color: var(--text-primary); font-size: var(--text-xs); font-weight: var(--weight-semibold); }
  .batch-migration-copy span { color: var(--text-muted); font-size: var(--text-2xs); }
  .batch-migration-actions { display: flex; gap: var(--sp-2); flex-shrink: 0; }
  .batch-migration-actions button { padding: 5px 9px; border-radius: var(--radius-md); border: 1px solid var(--border-dim); background: var(--bg-overlay); color: var(--text-muted); font: inherit; font-size: var(--text-2xs); cursor: pointer; }
  .batch-migration-actions button:hover { color: var(--text-primary); border-color: var(--border-strong); }
  .batch-migration-actions .batch-migration-review { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .tabActive { color: var(--accent-fg); background: var(--accent-muted); border-color: var(--accent-dim); }
  .tabs-anims .tabActive { background: transparent; border-color: transparent; }
  .tabActive:hover { color: var(--accent-fg); }
</style>
