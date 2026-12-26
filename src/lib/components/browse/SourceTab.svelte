<script lang="ts">
  import { isInLibrary, setInLibrary, setInFolder, foldersOf, loadLibrary, loadLibraryFolders, libraryState } from "#lib/state/library.svelte.ts";
  import { confirmLibraryRemoval } from "#lib/components/shared/manga/lib/confirmRemoval.ts";
  import { addToast } from "#lib/state/notifications.svelte.ts";
  import { onDestroy, untrack } from "svelte";
  import { tsunagu }            from "#lib/server-adapters/tsunagu/index.ts";
  import { toBrowseManga, coverFirst } from "#lib/components/browse/lib/searchFilter.ts";
  import { settingsState, updateSettings } from "#lib/state/settings.svelte.ts";
  import { sourceErrorInfo } from "#lib/core/sourceErrors.ts";
  import { resolvedCover } from "#lib/core/cover/coverResolver.ts";
  import Thumbnail              from "#lib/components/shared/manga/Thumbnail.svelte";
  import ExtensionIcon          from "#lib/components/extensions/ExtensionIcon.svelte";
  import ContextMenu            from "#lib/components/shared/ui/ContextMenu.svelte";
  import { PushPin, PushPinSlash, ArrowRight, Plus, Check, Shuffle, ArrowCounterClockwise } from "phosphor-svelte";
  import type { Manga, Source } from "#lib/types/index.ts";
  import type { FilterInput, FilterNode, Folder, MangaInfo } from "#lib/server-adapters/types.ts";
  import type { SavedSourceSearch } from "#lib/types/settings.ts";
  import { clearSourceSearchHistory, recordSourceSearchHistory, removeSourceSearchHistoryEntry } from "#lib/core/searchHistory.ts";
  import SourceFilters from "#lib/components/browse/SourceFilters.svelte";
  import { langBadge, LANG_ALL } from "#lib/core/lang.ts";
  import { longPress } from "#lib/core/ui/touchscreen.ts";
  import { t } from "#lib/i18n/index.svelte.ts";
  import { startPerformanceSpan, type PerformanceSampleStatus } from "#lib/core/performance/performanceMetrics.ts";
  import { readSourceBrowseSnapshot, saveSourceBrowseSnapshot, clearSourceBrowseSnapshot } from "#lib/components/browse/lib/searchTabSessions.ts";
  import { compatibleQuickAddFolders, matchesResolvedSourceIdentity, quickAddFolderPath, sourceResultKey } from "#lib/components/browse/lib/quickAdd.ts";
  import { focusTrap } from "#lib/core/ui/focusTrap.ts";
  import { shuffleCopy } from "#lib/core/shuffle.ts";

  interface Props {
    allSources:           Source[];
    loadingSources:       boolean;
    localSource:          Source | null;
    onPreview:            (m: Manga) => void;
    onSearchActivity:     (active: boolean) => void;
    preselectedSourceId?: string;
    preselectedQuery?: string;
  }
  let { allSources, loadingSources, localSource, onPreview, onSearchActivity, preselectedSourceId, preselectedQuery = "" }: Props = $props();

  const restoredSourceBrowse = readSourceBrowseSnapshot(preselectedSourceId ?? "", preselectedQuery);
  let src_restorePending = $state(restoredSourceBrowse !== null);
  let src_activeSource: Source | null = $state(restoredSourceBrowse?.source ?? null);
  let src_activeSourceId = $state(restoredSourceBrowse?.source.id ?? "");
  let src_browseResults: Manga[]      = $state(restoredSourceBrowse?.results ?? []);
  let src_loadingBrowse               = $state(false);
  let src_loadingMore                  = $state(false);
  let src_loadMoreError: string | null = $state(restoredSourceBrowse?.loadMoreError ?? null);
  let src_filterNodes: FilterNode[] = $state(restoredSourceBrowse?.filterNodes ?? []);
  let src_filterLoading = $state(false);
  let src_filterError: string | null = $state(restoredSourceBrowse?.filterError ?? null);
  let src_filterPanelOpen = $state(restoredSourceBrowse?.filterPanelOpen ?? false);
  let src_appliedFilters: FilterInput[] = $state(restoredSourceBrowse?.appliedFilters ?? []);
  let src_browseType: "POPULAR" | "LATEST" | "SEARCH" = $state(restoredSourceBrowse?.browseType ?? "POPULAR");
  let src_savedSearchName = $state(restoredSourceBrowse?.savedSearchName ?? "");
  let src_editingSavedSearchId: string | null = $state(restoredSourceBrowse?.editingSavedSearchId ?? null);
  let src_editingSavedSearchName = $state(restoredSourceBrowse?.editingSavedSearchName ?? "");
  let src_libraryBusy: Set<string> = $state(new Set());
  let src_quickAddTarget: Manga | null = $state(null);
  let src_quickAddFolders: Folder[] = $state([]);
  let src_quickAddLoading = $state(false);
  let src_quickAddBusy = $state(false);
  let src_quickAddError: string | null = $state(null);
  let src_quickAddLoadSeq = 0;
  let src_filterLoadSeq = 0;
  let src_browseQuery                 = $state(restoredSourceBrowse?.browseQuery ?? "");
  let src_submitted                   = $state(restoredSourceBrowse?.submittedQuery ?? "");
  let src_hasNextPage                 = $state(restoredSourceBrowse?.hasNextPage ?? false);
  let src_currentPage                 = $state(restoredSourceBrowse?.currentPage ?? 1);
  let src_originalBrowseOrder: Manga[] | null = $state(null);
  let src_browseShuffled = $state(false);
  let src_browseError: string | null  = $state(restoredSourceBrowse?.browseError ?? null);
  let src_abortCtrl: AbortController | null = null;
  let src_sidebarEl: HTMLDivElement | undefined = $state();
  let src_resultsEl: HTMLDivElement | undefined = $state();
  let src_filterPanelEl: HTMLDivElement | undefined = $state();
  let src_restoreResultsScrollTop = $state<number | null>(restoredSourceBrowse?.resultScrollTop ?? null);
  let src_restoreSidebarScrollTop = $state<number | null>(restoredSourceBrowse?.sidebarScrollTop ?? null);
  let src_restoreFilterScrollTop = $state<number | null>(restoredSourceBrowse?.filterPanelScrollTop ?? null);
  let srcFirstCoverFinish: ((status?: PerformanceSampleStatus) => void) | null = null;

  let ctx_x      = $state(0);
  let ctx_y      = $state(0);
  let ctx_source: Source | null = $state(null);

  const pinnedIds     = $derived(settingsState.settings.pinnedSourceIds ?? []);
  const src_savedSearches = $derived(
    settingsState.settings.savedSourceSearches?.[src_activeSourceId] ?? []
  );
  const src_recentSearches = $derived(
    settingsState.settings.sourceSearchHistory?.[src_activeSourceId] ?? []
  );
  const src_hideSavedResults = $derived(settingsState.settings.hideSavedSourceResults ?? false);
  const src_visibleResults = $derived(
    src_hideSavedResults ? src_browseResults.filter((m) => !isInLibrary(m)) : src_browseResults
  );
  const pinnedSources = $derived(
    pinnedIds
      .map((id: string) => allSources.find((s) => s.id === id))
      .filter((s: Source | undefined): s is Source => !!s)
  );

  $effect(() => {
    if (!preselectedSourceId || !allSources.length || src_activeSource || src_restorePending) return;
    const target = allSources.find((s) => s.id === preselectedSourceId);
    if (target) srcSelectSource(target, preselectedQuery.trim());
  });

  $effect(() => {
    const sources = allSources;
    if (!src_restorePending || loadingSources || sources.length === 0) return;
    const snapshot = restoredSourceBrowse;
    if (!snapshot) {
      src_restorePending = false;
      return;
    }
    const target = sources.find((candidate) => candidate.id === snapshot.source.id);
    untrack(() => {
      src_restorePending = false;
      if (!target) {
        src_activeSource = null;
        src_activeSourceId = "";
        src_browseResults = [];
        src_submitted = "";
        src_browseQuery = "";
        src_hasNextPage = false;
        clearSourceBrowseSnapshot();
        return;
      }
      src_activeSource = target;
      src_activeSourceId = target.id;
      if (snapshot.filterLoadPending && target.id !== localSource?.id) void srcLoadFilterOptions(target);
      if (snapshot.browsePending || snapshot.loadingMore) {
        const page = snapshot.loadingMore ? snapshot.currentPage + 1 : 1;
        void srcFetchBrowse(
          target,
          snapshot.browseType,
          snapshot.browseType === "SEARCH" ? snapshot.submittedQuery || undefined : undefined,
          page,
          snapshot.appliedFilters,
        );
      }
    });
  });

  $effect(() => {
    const active = src_activeSource;
    if (active && allSources.length && !allSources.some((s) => s.id === active.id)) {
      src_abortCtrl?.abort();
      src_abortCtrl = null;
      untrack(() => {
        src_activeSource = null;
        src_activeSourceId = "";
        src_browseQuery = "";
        src_submitted = "";
        src_browseResults = [];
        src_hasNextPage = false;
        src_loadingBrowse = false;
        src_loadingMore = false;
        src_loadMoreError = null;
        src_filterLoadSeq++;
        src_filterNodes = [];
        src_filterLoading = false;
        src_filterPanelOpen = false;
        src_appliedFilters = [];
      });
    }
  });

  const src_visibleSources = $derived(allSources);

  function toFilterInputs(nodes: FilterNode[]): FilterInput[] {
    const out: FilterInput[] = [];
    for (const node of nodes) {
      switch (node.__typename) {
        case "HeaderFilter":
        case "SeparatorFilter":
          out.push({ name: node.name });
          break;
        case "SelectFilter": out.push({ name: node.name, select: { state: node.state } }); break;
        case "TextFilter": out.push({ name: node.name, text: { state: node.state } }); break;
        case "CheckBoxFilter": out.push({ name: node.name, checkbox: { state: node.state } }); break;
        case "TriStateFilter": out.push({ name: node.name, tristate: { state: node.state } }); break;
        case "SortFilter":
          out.push({ name: node.name, sort: { hasState: node.hasState, index: node.index, ascending: node.ascending } });
          break;
        case "GroupFilter": {
          const children = toFilterInputs(node.children);
          out.push({ name: node.name, group: { children } });
          break;
        }
      }
    }
    return out;
  }

  function hasInteractiveFilters(nodes: FilterNode[]): boolean {
    return nodes.some((node) => {
      if (node.__typename === "GroupFilter") return hasInteractiveFilters(node.children);
      return node.__typename !== "HeaderFilter" && node.__typename !== "SeparatorFilter";
    });
  }

  async function srcLoadFilterOptions(src: Source) {
    const request = ++src_filterLoadSeq;
    src_filterNodes = [];
    src_filterError = null;
    src_filterLoading = src.id !== localSource?.id;
    if (!src_filterLoading) return;
    onSearchActivity(true);
    try {
      const nodes = await tsunagu.filterOptions(src.id);
      if (request !== src_filterLoadSeq || src_activeSource?.id !== src.id) return;
      src_filterNodes = nodes ?? [];
    } catch (error: unknown) {
      if (request !== src_filterLoadSeq || src_activeSource?.id !== src.id) return;
      src_filterError = String((error as any)?.message ?? error);
    } finally {
      if (request === src_filterLoadSeq) src_filterLoading = false;
      onSearchActivity(false);
    }
  }

  function srcResetFilters() {
    if (!src_activeSource || src_activeSource.id === localSource?.id) return;
    void srcLoadFilterOptions(src_activeSource);
    src_appliedFilters = [];
    src_browseType = "POPULAR";
    src_submitted = "";
    src_browseQuery = "";
    void srcFetchBrowse(src_activeSource, "POPULAR");
  }

  function srcUpdateSavedSearches(next: SavedSourceSearch[]) {
    if (!src_activeSourceId) return;
    const current = settingsState.settings.savedSourceSearches ?? {};
    updateSettings({ savedSourceSearches: { ...current, [src_activeSourceId]: next } });
  }

  function srcSaveSearch() {
    if (!src_activeSource || src_activeSource.id === localSource?.id) return;
    if (!src_browseQuery.trim() && !hasInteractiveFilters(src_filterNodes)) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const name = src_savedSearchName.trim() || src_browseQuery.trim() || t("browse.source.savedFilters");
    const entry: SavedSourceSearch = {
      id,
      name,
      query: src_browseQuery.trim(),
      filters: JSON.parse(JSON.stringify(src_filterNodes)) as FilterNode[],
      createdAt: Date.now(),
    };
    srcUpdateSavedSearches([entry, ...src_savedSearches].slice(0, 50));
    src_savedSearchName = "";
    addToast({ kind: "success", title: t("browse.source.searchSaved") });
  }

  function srcApplySavedSearch(saved: SavedSourceSearch) {
    if (!src_activeSource) return;
    src_filterNodes = JSON.parse(JSON.stringify(saved.filters)) as FilterNode[];
    src_browseQuery = saved.query;
    const filters = toFilterInputs(src_filterNodes);
    src_appliedFilters = filters;
    src_submitted = saved.query;
    src_browseType = "SEARCH";
    src_filterPanelOpen = false;
    void srcFetchBrowse(src_activeSource, "SEARCH", saved.query, 1, filters);
  }

  function srcBeginRenameSavedSearch(saved: SavedSourceSearch) {
    src_editingSavedSearchId = saved.id;
    src_editingSavedSearchName = saved.name;
  }

  function srcCommitRenameSavedSearch() {
    const id = src_editingSavedSearchId;
    const name = src_editingSavedSearchName.trim();
    if (!id || !name) return;
    srcUpdateSavedSearches(src_savedSearches.map((saved) => saved.id === id ? { ...saved, name } : saved));
    src_editingSavedSearchId = null;
    src_editingSavedSearchName = "";
  }

  function srcDeleteSavedSearch(saved: SavedSourceSearch) {
    if (!confirm(t("browse.source.confirmDeleteSavedSearch", { name: saved.name }))) return;
    srcUpdateSavedSearches(src_savedSearches.filter((item) => item.id !== saved.id));
    if (src_editingSavedSearchId === saved.id) src_editingSavedSearchId = null;
  }

  function srcToggleHideSavedResults() {
    updateSettings({ hideSavedSourceResults: !src_hideSavedResults });
  }

  function srcSetBrowseType(type: "POPULAR" | "LATEST") {
    if (!src_activeSource || (type === "LATEST" && !src_activeSource.supportsLatest)) return;
    src_browseQuery = "";
    src_submitted = "";
    src_appliedFilters = [];
    src_browseType = type;
    void srcLoadFilterOptions(src_activeSource);
    void srcFetchBrowse(src_activeSource, type);
  }

  function srcShuffleBrowse() {
    if (src_browseShuffled || src_browseResults.length < 2 || src_loadingBrowse || src_loadingMore) return;
    src_originalBrowseOrder = [...src_browseResults];
    src_browseResults = shuffleCopy(src_browseResults);
    src_browseShuffled = true;
  }

  function srcRevertBrowse() {
    if (!src_browseShuffled || !src_originalBrowseOrder) return;
    src_browseResults = [...src_originalBrowseOrder];
    src_originalBrowseOrder = null;
    src_browseShuffled = false;
  }

  function srcSetLibraryBusy(key: string, busy: boolean) {
    const next = new Set(src_libraryBusy);
    if (busy) next.add(key);
    else next.delete(key);
    src_libraryBusy = next;
  }

  function srcPatchBrowseResult(m: Manga, mediaId: string, inLibrary: boolean) {
    const key = sourceResultKey(m);
    if (!key) return;
    src_browseResults = src_browseResults.map((item) =>
      sourceResultKey(item) === key ? { ...item, id: mediaId, inLibrary } : item
    );
  }

  async function srcResolveSourceMedia(m: Manga): Promise<MangaInfo> {
    const extensionId = m.extensionId?.trim();
    const sourceEntryId = m.sourceEntryId?.trim();
    if (!extensionId || !sourceEntryId) {
      throw new Error(t("browse.source.quickAddIdentityUnavailable"));
    }

    const resolved = await tsunagu.mangaInfo(extensionId, sourceEntryId, false);
    if (!matchesResolvedSourceIdentity({ extensionId, sourceEntryId }, resolved)) {
      throw new Error(t("browse.source.quickAddIdentityMismatch"));
    }
    return resolved;
  }

  function srcCloseQuickAdd(force = false) {
    if (src_quickAddBusy && !force) return;
    src_quickAddLoadSeq++;
    src_quickAddTarget = null;
    src_quickAddFolders = [];
    src_quickAddLoading = false;
    src_quickAddError = null;
  }

  async function srcLoadQuickAddFolders() {
    const target = src_quickAddTarget;
    const key = target ? sourceResultKey(target) : null;
    if (!target || !key || src_quickAddLoading || src_quickAddBusy) return;
    const request = ++src_quickAddLoadSeq;
    src_quickAddLoading = true;
    src_quickAddError = null;
    srcSetLibraryBusy(key, true);
    try {
      const folders = await loadLibraryFolders();
      if (request !== src_quickAddLoadSeq || src_quickAddTarget !== target) return;
      src_quickAddFolders = compatibleQuickAddFolders(folders, target.contentType) as Folder[];
    } catch (error: unknown) {
      if (request === src_quickAddLoadSeq && src_quickAddTarget === target) {
        src_quickAddError = String((error as any)?.message ?? error);
      }
    } finally {
      if (request === src_quickAddLoadSeq) src_quickAddLoading = false;
      srcSetLibraryBusy(key, false);
    }
  }

  function srcOpenQuickAdd(m: Manga) {
    const key = sourceResultKey(m);
    if (!key || src_libraryBusy.has(key) || src_quickAddTarget) return;
    src_quickAddTarget = m;
    src_quickAddFolders = [];
    src_quickAddError = null;
    void srcLoadQuickAddFolders();
  }

  async function srcSaveQuickAdd(destinationFolderId: string | null) {
    const target = src_quickAddTarget;
    const key = target ? sourceResultKey(target) : null;
    if (!target || !key || src_quickAddBusy || src_quickAddLoading || src_libraryBusy.has(key)) return;

    const folder = destinationFolderId
      ? src_quickAddFolders.find((item) => item.id === destinationFolderId)
      : null;
    if (destinationFolderId && !folder) {
      src_quickAddError = t("browse.source.quickAddFolderUnavailable");
      return;
    }

    src_quickAddBusy = true;
    src_quickAddError = null;
    srcSetLibraryBusy(key, true);
    try {
      // Resolve by source identity immediately before writing; never trust the card's ID alone.
      const resolved = await srcResolveSourceMedia(target);
      if (folder) {
        const stillAvailable = compatibleQuickAddFolders([folder], target.contentType)
          .some((item) => item.id === folder.id);
        if (!stillAvailable) throw new Error(t("browse.source.quickAddFolderUnavailable"));
        await setInFolder(resolved.id, folder.id, true);
      } else {
        await setInLibrary(resolved.id, true);
      }

      srcPatchBrowseResult(target, resolved.id, true);
      const destination = folder ? quickAddFolderPath(folder, src_quickAddFolders) : t("browse.source.quickAddSavedAll");
      srcCloseQuickAdd(true);
      addToast({
        kind: "success",
        title: t("browse.source.quickAddSuccessTitle"),
        body: t("browse.source.quickAddSuccessBody", { title: target.title, destination }),
      });
    } catch (error: unknown) {
      src_quickAddError = String((error as any)?.message ?? error);
    } finally {
      src_quickAddBusy = false;
      srcSetLibraryBusy(key, false);
    }
  }

  async function srcRemoveFromLibrary(m: Manga, key: string) {
    if (src_libraryBusy.has(key)) return;
    srcSetLibraryBusy(key, true);
    try {
      const resolved = await srcResolveSourceMedia(m);
      await loadLibrary(true);
      if (libraryState.error) throw new Error(libraryState.error);
      if (!confirmLibraryRemoval(foldersOf(resolved.id))) return;
      await setInLibrary(resolved.id, false);
      srcPatchBrowseResult(m, resolved.id, false);
      addToast({
        kind: "success",
        title: t("browse.source.removedFromLibrary"),
      });
    } catch (error: unknown) {
      addToast({
        kind: "error",
        title: t("browse.source.libraryActionFailed"),
        body: String((error as any)?.message ?? error),
      });
    } finally {
      srcSetLibraryBusy(key, false);
    }
  }

  function srcToggleLibrary(m: Manga) {
    const key = sourceResultKey(m);
    if (!key) {
      addToast({ kind: "error", title: t("browse.source.quickAddIdentityUnavailable") });
      return;
    }
    if (src_libraryBusy.has(key) || src_quickAddTarget) return;
    if (isInLibrary(m)) {
      void srcRemoveFromLibrary(m, key);
    } else {
      srcOpenQuickAdd(m);
    }
  }

  function srcApplyFilters() {
    if (!src_activeSource || src_activeSource.id === localSource?.id) return;
    const filters = toFilterInputs(src_filterNodes);
    const query = src_browseQuery.trim();
    if (!query && !hasInteractiveFilters(src_filterNodes)) return;
    src_appliedFilters = filters;
    src_submitted = query;
    src_browseType = "SEARCH";
    void srcFetchBrowse(src_activeSource, "SEARCH", query, 1, filters);
  }

  function describeBrowseError(error: unknown): string {
    const info = sourceErrorInfo(error);
    if (info) {
      return info.cloudflare
        ? t("browse.source.cloudflareError")
        : t("browse.source.errorDetail", { label: info.label, message: info.message });
    }
    return /connection reset|socket|timeout|timed out|ECONN|unreachable|handshake/i.test(String((error as any)?.message ?? error))
      ? t("browse.source.unreachable")
      : String((error as any)?.message ?? t("browse.source.loadFailed"));
  }

  function srcRecordFirstCover() {
    if (!srcFirstCoverFinish) return;
    srcFirstCoverFinish("success");
    srcFirstCoverFinish = null;
  }

  async function srcFetchBrowse(src: Source, type: "POPULAR" | "LATEST" | "SEARCH", q?: string, page = 1, filters: FilterInput[] = []) {
    const query = type === "SEARCH" ? (q ?? "").trim() : "";
    if (page === 1 && query) {
      updateSettings({
        sourceSearchHistory: recordSourceSearchHistory(
          settingsState.settings.sourceSearchHistory,
          src.id,
          query,
        ),
      });
    }
    let thisFirstCoverFinish: ((status?: PerformanceSampleStatus) => void) | null = null;
    if (page > 1) {
      if (src_loadingBrowse || src_loadingMore || !src_hasNextPage || src_activeSource?.id !== src.id || src_submitted !== query) return;
      src_loadingMore = true;
      src_loadMoreError = null;
    } else {
      src_abortCtrl?.abort();
      srcFirstCoverFinish?.("cancelled");
      thisFirstCoverFinish = startPerformanceSpan("browse.source.first_cover");
      srcFirstCoverFinish = thisFirstCoverFinish;
      src_loadingBrowse = true;
      src_loadingMore = false;
      src_loadMoreError = null;
      src_browseResults = [];
      src_originalBrowseOrder = null;
      src_browseShuffled = false;
      src_browseError = null;
      src_hasNextPage = false;
      src_browseType = type;
    }

    const finishPage = startPerformanceSpan(page === 1 ? "browse.source.first_page" : "browse.source.next_page");
    const finishSourceRequest = startPerformanceSpan(`browse.source.${type.toLowerCase()}:${src.displayName}`);
    const finishFirstResult = page === 1 ? startPerformanceSpan("browse.source.first_result") : null;
    let requestStatus: PerformanceSampleStatus = "success";
    const ctrl = new AbortController();
    src_abortCtrl = ctrl;
    const sourceId = src.id;
    onSearchActivity(true);
    try {
      const pkgName = src.id;
      const isLocal = !!localSource && src.id === localSource.id;
      const result = isLocal
        ? await tsunagu.localSourceSearch(query, page, ctrl.signal)
        : type === "SEARCH"
          ? await tsunagu.search(pkgName, query, page, filters, ctrl.signal)
          : type === "LATEST"
            ? await tsunagu.latestUpdates(pkgName, page, ctrl.signal)
            : await tsunagu.popularManga(pkgName, page, ctrl.signal);
      if (
        ctrl.signal.aborted ||
        src_activeSource?.id !== sourceId ||
        src_submitted !== query
      ) {
        requestStatus = "cancelled";
        return;
      }

      const incoming = result.results.map((item) => toBrowseManga(item, pkgName, src.id, src.contentType));
      requestStatus = incoming.length > 0 ? "success" : "empty";
      if (page === 1) {
        src_browseResults = coverFirst(incoming);
        const resultStatus: PerformanceSampleStatus = incoming.length > 0 ? "success" : "empty";
        finishFirstResult?.(resultStatus);
        if (!incoming.length && srcFirstCoverFinish === thisFirstCoverFinish && thisFirstCoverFinish) {
          thisFirstCoverFinish("empty");
          srcFirstCoverFinish = null;
        }
      } else {
        const seen = new Set(src_browseResults.map((item) => `${item.extensionId ?? item.sourceId ?? src.id}-${item.sourceEntryId ?? item.id}`));
        const appended = incoming.filter((item) => {
          const key = `${item.extensionId ?? item.sourceId ?? src.id}-${item.sourceEntryId ?? item.id}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        if (src_browseShuffled) {
          src_originalBrowseOrder = [...(src_originalBrowseOrder ?? src_browseResults), ...appended];
          src_browseResults = coverFirst([...src_browseResults, ...shuffleCopy(appended)]);
        } else {
          src_browseResults = coverFirst([...src_browseResults, ...appended]);
        }
      }
      src_hasNextPage = result.hasNextPage;
      src_currentPage = page;
    } catch (error: unknown) {
      requestStatus = ctrl.signal.aborted ? "cancelled" : "error";
      if (!ctrl.signal.aborted) {
        console.error(error);
        const info = sourceErrorInfo(error);
        if (info?.code === "SOURCE_NOT_FOUND") {
          requestStatus = "empty";
          if (page === 1) src_browseError = null;
          else {
            src_hasNextPage = false;
            src_loadMoreError = null;
          }
        } else if (page === 1) {
          src_browseError = describeBrowseError(error);
        } else {
          src_loadMoreError = describeBrowseError(error);
        }
      }
    } finally {
      finishPage(requestStatus);
      finishSourceRequest(requestStatus);
      finishFirstResult?.(requestStatus);
      if (page === 1 && requestStatus !== "success" && thisFirstCoverFinish && srcFirstCoverFinish === thisFirstCoverFinish) {
        thisFirstCoverFinish(requestStatus);
        srcFirstCoverFinish = null;
      }
      if (!ctrl.signal.aborted && src_abortCtrl === ctrl) {
        if (page === 1) src_loadingBrowse = false;
        else src_loadingMore = false;
        src_abortCtrl = null;
      }
      onSearchActivity(false);
    }
  }

  function srcLoadNextPage() {
    if (!src_activeSource || src_loadingBrowse || src_loadingMore || !src_hasNextPage) return;
    void srcFetchBrowse(
      src_activeSource,
      src_browseType,
      src_submitted || undefined,
      src_currentPage + 1,
      src_appliedFilters,
    );
  }

  function observeLoadMore(node: HTMLElement) {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) srcLoadNextPage();
    }, { rootMargin: "480px 0px" });
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }

  function srcSelectSource(src: Source, initialQuery = "") {
    src_activeSource = src;
    src_activeSourceId = src.id;
    src_browseQuery = initialQuery;
    src_submitted = initialQuery;
    src_appliedFilters = [];
    src_filterPanelOpen = false;
    src_filterError = null;
    src_browseType = initialQuery ? "SEARCH" : "POPULAR";
    void srcLoadFilterOptions(src);
    void srcFetchBrowse(src, initialQuery ? "SEARCH" : "POPULAR", initialQuery || undefined);
  }

  function srcHandleSearch() {
    if (!src_activeSource) return;
    const query = src_browseQuery.trim();
    const filters = toFilterInputs(src_filterNodes);
    if (!query && !hasInteractiveFilters(src_filterNodes)) return;
    src_appliedFilters = filters;
    src_submitted = query;
    src_browseType = "SEARCH";
    void srcFetchBrowse(src_activeSource, "SEARCH", query, 1, filters);
  }

  function srcUseRecentSearch(query: string) {
    if (!src_activeSource || !query.trim()) return;
    src_browseQuery = query;
    srcHandleSearch();
  }

  function srcRemoveRecentSearch(query: string) {
    if (!src_activeSource) return;
    updateSettings({
      sourceSearchHistory: removeSourceSearchHistoryEntry(
        settingsState.settings.sourceSearchHistory,
        src_activeSource.id,
        query,
      ),
    });
  }

  function srcClearRecentSearches() {
    if (!src_activeSource) return;
    updateSettings({
      sourceSearchHistory: clearSourceSearchHistory(
        settingsState.settings.sourceSearchHistory,
        src_activeSource.id,
      ),
    });
  }

  function srcClearSearch() {
    src_browseQuery = "";
    src_submitted = "";
    src_appliedFilters = [];
    src_browseType = "POPULAR";
    if (src_activeSource) {
      void srcLoadFilterOptions(src_activeSource);
      void srcFetchBrowse(src_activeSource, "POPULAR");
    }
  }

  function openCtx(e: MouseEvent, src: Source) {
    e.preventDefault();
    ctx_x = e.clientX; ctx_y = e.clientY; ctx_source = src;
  }
  function closeCtx() { ctx_source = null; }

  function sourceLongPress(node: HTMLElement, src: Source) {
    return longPress(node, {
      onLongPress(e) { ctx_x = e.clientX; ctx_y = e.clientY; ctx_source = src; },
    });
  }

  function togglePinnedSource(id: string) {
    const current = settingsState.settings.pinnedSourceIds ?? [];
    const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
    updateSettings({ pinnedSourceIds: next });
  }

  $effect(() => {
    const element = src_resultsEl;
    const target = src_restoreResultsScrollTop;
    void src_browseResults.length;
    if (target === null || !element || src_loadingBrowse || src_loadingMore) return;
    const frame = requestAnimationFrame(() => {
      if (src_resultsEl !== element || src_restoreResultsScrollTop !== target) return;
      element.scrollTop = Math.min(target, Math.max(0, element.scrollHeight - element.clientHeight));
      src_restoreResultsScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    const element = src_sidebarEl;
    const target = src_restoreSidebarScrollTop;
    if (target === null || !element || loadingSources) return;
    const frame = requestAnimationFrame(() => {
      if (src_sidebarEl !== element || src_restoreSidebarScrollTop !== target) return;
      element.scrollTop = Math.min(target, Math.max(0, element.scrollHeight - element.clientHeight));
      src_restoreSidebarScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    const element = src_filterPanelEl;
    const target = src_restoreFilterScrollTop;
    if (target === null || !element) return;
    const frame = requestAnimationFrame(() => {
      if (src_filterPanelEl !== element || src_restoreFilterScrollTop !== target) return;
      element.scrollTop = Math.min(target, Math.max(0, element.scrollHeight - element.clientHeight));
      src_restoreFilterScrollTop = null;
    });
    return () => cancelAnimationFrame(frame);
  });

  onDestroy(() => {
    srcFirstCoverFinish?.("cancelled");
    srcFirstCoverFinish = null;
    if (src_activeSource) {
      saveSourceBrowseSnapshot({
        source: src_activeSource,
        selectedLang: LANG_ALL,
        results: src_originalBrowseOrder ?? src_browseResults,
        browseType: src_browseType,
        browseQuery: src_browseQuery,
        submittedQuery: src_submitted,
        hasNextPage: src_hasNextPage,
        currentPage: src_currentPage,
        browseError: src_browseError,
        loadMoreError: src_loadMoreError,
        filterNodes: src_filterNodes,
        appliedFilters: src_appliedFilters,
        filterPanelOpen: src_filterPanelOpen,
        filterError: src_filterError,
        filterLoadPending: src_filterLoading,
        browsePending: src_loadingBrowse,
        loadingMore: src_loadingMore,
        resultScrollTop: src_resultsEl?.scrollTop ?? src_restoreResultsScrollTop ?? 0,
        sidebarScrollTop: src_sidebarEl?.scrollTop ?? src_restoreSidebarScrollTop ?? 0,
        filterPanelScrollTop: src_filterPanelEl?.scrollTop ?? src_restoreFilterScrollTop ?? 0,
        savedSearchName: src_savedSearchName,
        editingSavedSearchId: src_editingSavedSearchId,
        editingSavedSearchName: src_editingSavedSearchName,
      });
    } else {
      clearSourceBrowseSnapshot();
    }
    src_abortCtrl?.abort();
  });
</script>

<div class="splitRoot">
  <div class="splitSidebar">
    {#if loadingSources}
      <div class="splitLoading">
        <svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" class="anim-spin" style="color:var(--text-faint)" aria-hidden="true">
          <path d="M232,128a104,104,0,0,1-208,0c0-41,23.81-78.36,60.66-95.27a8,8,0,0,1,6.68,14.54C60.15,61.59,40,93.27,40,128a88,88,0,0,0,176,0c0-34.73-20.15-66.41-51.34-80.73a8,8,0,0,1,6.68-14.54C208.19,49.64,232,87,232,128Z"/>
        </svg>
      </div>
    {:else}
      <div class="splitList" bind:this={src_sidebarEl}>
        {#if localSource}
          <button
            class="splitItem splitItemSource"
            class:splitItemActive={src_activeSource?.id === localSource.id}
            onclick={() => srcSelectSource(localSource)}
            oncontextmenu={(e) => openCtx(e, localSource)}
            use:sourceLongPress={localSource}
          >
            <div class="localSourceIcon">
              <svg width="12" height="12" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                <path d="M128,20A108,108,0,1,0,236,128,108.12,108.12,0,0,0,128,20Zm0,192a84,84,0,1,1,84-84A84.09,84.09,0,0,1,128,212Zm44-84a44,44,0,1,1-44-44A44.05,44.05,0,0,1,172,128Z"/>
              </svg>
            </div>
            <span class="splitItemLabel">{t("extensions.local.name")}</span>
          </button>
          <div class="localDivider"></div>
        {/if}

        {#if pinnedSources.length > 0}
          <p class="sectionLabel">{t("browse.source.pinned")}</p>
          {#each pinnedSources as src (src.id)}
            <button
              class="splitItem splitItemSource"
              class:splitItemActive={src_activeSource?.id === src.id}
              onclick={() => srcSelectSource(src)}
              oncontextmenu={(e) => openCtx(e, src)}
              use:sourceLongPress={src}
            >
              <ExtensionIcon src={src.iconUrl} alt="" size={20} class="splitSourceIcon" />
              <span class="splitItemLabel">{src.name}</span>
              <span class="sourceLang">{langBadge(src.lang)}</span>
              <span class="pinIndicator" title={t("browse.source.pinned")}>
                <PushPin size={9} weight="fill" />
              </span>
              {#if src.isNsfw}<span class="nsfwBadge">18+</span>{/if}
            </button>
          {/each}
          <div class="localDivider"></div>
          <p class="sectionLabel">{t("browse.source.allSources")}</p>
        {/if}

        {#each src_visibleSources as src (src.id)}
          <button
            class="splitItem splitItemSource"
            class:splitItemActive={src_activeSource?.id === src.id}
            onclick={() => srcSelectSource(src)}
            oncontextmenu={(e) => openCtx(e, src)}
            use:sourceLongPress={src}
          >
            <ExtensionIcon src={src.iconUrl} alt="" size={20} class="splitSourceIcon" />
            <span class="splitItemLabel">{src.name}</span>
            <span class="sourceLang">{langBadge(src.lang)}</span>
            {#if src.isNsfw}<span class="nsfwBadge">18+</span>{/if}
          </button>
        {/each}
        {#if src_visibleSources.length === 0}
          <p class="splitEmpty">{t("browse.source.noSourcesForLanguage")}</p>
        {/if}
      </div>
    {/if}
  </div>

  <div class="splitContent">
    {#if !src_activeSource}
      <div class="empty">
        <svg width="32" height="32" viewBox="0 0 256 256" fill="currentColor" class="emptyIcon" aria-hidden="true">
          <path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"/>
        </svg>
        <p class="emptyText">{t("browse.source.emptyTitle")}</p>
        <p class="emptyHint">{t("browse.source.emptyHint")}</p>
      </div>
    {:else}
      <div class="splitContentHeader">
        <div class="splitSourceTitle">
          <ExtensionIcon src={src_activeSource.iconUrl} alt="" size={20} class="splitSourceIcon" />
          <span class="splitContentTitle">{src_activeSource.displayName}</span>
          {#if src_loadingBrowse}
            <svg width="13" height="13" viewBox="0 0 256 256" fill="currentColor" class="anim-spin" style="color:var(--text-faint)" aria-hidden="true">
              <path d="M232,128a104,104,0,0,1-208,0c0-41,23.81-78.36,60.66-95.27a8,8,0,0,1,6.68,14.54C60.15,61.59,40,93.27,40,128a88,88,0,0,0,176,0c0-34.73-20.15-66.41-51.34-80.73a8,8,0,0,1,6.68-14.54C208.19,49.64,232,87,232,128Z"/>
            </svg>
          {:else if src_browseResults.length > 0}
            <span class="splitResultCount">{t("browse.source.resultCount", { count: src_browseResults.length })}</span>
          {/if}
        </div>
      </div>

      <div class="sourceBrowseBar">
        <div class="searchBar" style="flex:1">
          <svg width="12" height="12" viewBox="0 0 256 256" fill="currentColor" class="searchIcon" aria-hidden="true">
            <path d="M229.66,218.34l-50.07-50.07a88,88,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.31ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/>
          </svg>
          <input
            bind:value={src_browseQuery}
            class="searchInput"
            placeholder={t("browse.source.searchPlaceholder", { name: src_activeSource.displayName })}
            onkeydown={(e) => e.key === "Enter" && srcHandleSearch()}
          />
          {#if src_submitted}
            <button class="clearBtn" title={t("browse.source.clearSearch")} onclick={srcClearSearch}>×</button>
          {/if}
        </div>
        <button class="searchBtn" onclick={srcHandleSearch} disabled={(!src_browseQuery.trim() && !hasInteractiveFilters(src_filterNodes)) || src_loadingBrowse}>{t("common.search")}</button>
      </div>

      {#if src_activeSource.id !== localSource?.id && !src_browseQuery.trim() && src_recentSearches.length > 0}
        <div class="recentSourceSearches">
          <div class="recentSourceSearchesHeader">
            <span class="recentSourceSearchesTitle">{t("browse.source.recentSearches")}</span>
            <button class="recentSourceSearchesClear" type="button" onclick={srcClearRecentSearches}>
              {t("browse.source.clearRecentSearches")}
            </button>
          </div>
          <div class="recentSourceSearchesList">
            {#each src_recentSearches as entry (entry.query)}
              <div class="recentSourceSearchItem">
                <button class="recentSourceSearchApply" type="button" title={entry.query} onclick={() => srcUseRecentSearch(entry.query)}>
                  {entry.query}
                </button>
                <button
                  class="recentSourceSearchRemove"
                  type="button"
                  title={t("browse.source.removeRecentSearch")}
                  aria-label={t("browse.source.removeRecentSearch")}
                  onclick={() => srcRemoveRecentSearch(entry.query)}
                >×</button>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      <div class="sourceModeBar">
        <div class="sourceModeTabs">
          <button class="sourceModeTab" class:sourceModeTabActive={src_browseType === "POPULAR"} onclick={() => srcSetBrowseType("POPULAR")}>
            {t("browse.source.popular")}
          </button>
          {#if src_activeSource.supportsLatest}
            <button class="sourceModeTab" class:sourceModeTabActive={src_browseType === "LATEST"} onclick={() => srcSetBrowseType("LATEST")}>
              {t("browse.source.latest")}
            </button>
          {/if}
          {#if src_browseType !== "SEARCH" && src_browseResults.length > 0}
            <button class="sourceModeTab" type="button" onclick={srcShuffleBrowse}
              disabled={src_browseShuffled || src_browseResults.length < 2 || src_loadingBrowse || src_loadingMore}
              title={t("browse.source.shuffle")} aria-label={t("browse.source.shuffle")}>
              <Shuffle size={12} weight="bold" /> {t("browse.source.shuffle")}
            </button>
            {#if src_browseShuffled}
              <button class="sourceModeTab" type="button" onclick={srcRevertBrowse}
                disabled={src_loadingBrowse || src_loadingMore}
                title={t("browse.source.revert")} aria-label={t("browse.source.revert")}>
                <ArrowCounterClockwise size={12} weight="bold" /> {t("browse.source.revert")}
              </button>
            {/if}
          {/if}
        </div>

        {#if src_activeSource.id !== localSource?.id}
          <div class="nativeFilterBar">
            <button class="filterToggle" class:filterToggleActive={src_filterPanelOpen || src_appliedFilters.length > 0}
              onclick={() => src_filterPanelOpen = !src_filterPanelOpen} disabled={src_filterLoading || !hasInteractiveFilters(src_filterNodes)}>
              <span>{t("browse.source.filters")}</span>
              {#if src_filterLoading}<span class="filterTinySpinner"></span>{:else}<span class="filterCount">{src_filterNodes.length}</span>{/if}
              <span class="filterChevron">{src_filterPanelOpen ? "▴" : "▾"}</span>
            </button>
            {#if src_filterError}
              <span class="filterLoadError">{src_filterError}</span>
              <button class="filterRetry" onclick={() => src_activeSource && srcLoadFilterOptions(src_activeSource)}>{t("common.retry")}</button>
            {:else if !src_filterLoading && src_filterNodes.length === 0}
              <span class="filterHint">{t("browse.source.noNativeFilters")}</span>
            {/if}
          </div>
        {/if}

        <button class="hideSavedToggle" class:hideSavedToggleActive={src_hideSavedResults} onclick={srcToggleHideSavedResults}>
          {src_hideSavedResults ? t("browse.source.showSaved") : t("browse.source.hideSaved")}
        </button>
      </div>

      {#if src_activeSource.id !== localSource?.id}
        {#if src_filterPanelOpen && hasInteractiveFilters(src_filterNodes)}
          <div class="nativeFilterPanel" bind:this={src_filterPanelEl}>
            <SourceFilters nodes={src_filterNodes} onChange={(next) => src_filterNodes = next} />
            <div class="nativeFilterActions">
              <button class="filterReset" onclick={srcResetFilters}>{t("common.reset")}</button>
              <button class="filterApply" onclick={srcApplyFilters} disabled={!src_browseQuery.trim() && !hasInteractiveFilters(src_filterNodes)}>{t("browse.source.applyFilters")}</button>
            </div>
          </div>
        {/if}
      {/if}

      {#if src_activeSource.id !== localSource?.id}
        <div class="savedSearchesPanel">
          <div class="savedSearchesHeader">
            <span class="savedSearchesTitle">{t("browse.source.savedSearches")}</span>
            <div class="saveSearchControls">
              <input class="savedSearchNameInput" bind:value={src_savedSearchName} placeholder={t("browse.source.searchNamePlaceholder")} />
              <button class="saveSearchButton" onclick={srcSaveSearch} disabled={!src_browseQuery.trim() && !hasInteractiveFilters(src_filterNodes)}>
                {t("browse.source.saveSearch")}
              </button>
            </div>
          </div>
          {#if src_savedSearches.length > 0}
            <div class="savedSearchList">
              {#each src_savedSearches as saved (saved.id)}
                <div class="savedSearchRow">
                  {#if src_editingSavedSearchId === saved.id}
                    <input class="savedSearchRenameInput" bind:value={src_editingSavedSearchName} onkeydown={(event) => event.key === "Enter" && srcCommitRenameSavedSearch()} />
                    <button class="savedSearchSmallButton" onclick={srcCommitRenameSavedSearch} disabled={!src_editingSavedSearchName.trim()}>{t("common.save")}</button>
                    <button class="savedSearchSmallButton" onclick={() => src_editingSavedSearchId = null}>{t("common.cancel")}</button>
                  {:else}
                    <button class="savedSearchApply" onclick={() => srcApplySavedSearch(saved)} title={saved.query || t("browse.source.savedFilters")}>
                      <span class="savedSearchName">{saved.name}</span>
                      <span class="savedSearchSummary">{saved.query || t("browse.source.filtersOnly")}</span>
                    </button>
                    <button class="savedSearchSmallButton" onclick={() => srcBeginRenameSavedSearch(saved)} title={t("common.rename")}>{t("common.rename")}</button>
                    <button class="savedSearchSmallButton savedSearchDelete" onclick={() => srcDeleteSavedSearch(saved)} title={t("common.delete")}>{t("common.delete")}</button>
                  {/if}
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}

      {#if src_loadingBrowse && src_browseResults.length === 0}
        <div class="tagGrid" bind:this={src_resultsEl}>
          {#each Array(18) as _, i (i)}
            <div class="skCard"><div class="skeleton skCover"></div><div class="skeleton skTitle"></div></div>
          {/each}
        </div>
      {:else if src_visibleResults.length > 0 || src_browseResults.length > 0}
        <div class="tagGrid" bind:this={src_resultsEl}>
          {#each src_visibleResults as m, i (`${m.extensionId}-${m.sourceEntryId}`)}
            <div class="cardShell">
              <button class="card" onclick={() => onPreview(m)}>
                <div class="coverWrap">
                  <Thumbnail src={resolvedCover(m.id, m.thumbnailUrl)} fallbackSrc={m.metadata?.coverUrl} alt={m.title} class="cover" priority={i < 12 ? 12 - i : 0} id={m.id} contentType={m.contentType} onload={srcRecordFirstCover} />
                  {#if isInLibrary(m)}<span class="inLibBadge">{t("browse.common.saved")}</span>{/if}
                </div>
                <p class="cardTitle">{m.title}</p>
              </button>
              {#if src_activeSource.id !== localSource?.id}
                <button class="cardLibraryAction" class:cardLibraryActionSaved={isInLibrary(m)}
                  disabled={src_libraryBusy.has(sourceResultKey(m) ?? "")}
                  onclick={(event) => { event.stopPropagation(); srcToggleLibrary(m); }}
                  title={isInLibrary(m) ? t("browse.source.removeFromLibrary") : t("browse.source.addToLibrary")}
                  aria-label={isInLibrary(m) ? t("browse.source.removeFromLibrary") : t("browse.source.addToLibrary")}>
                  {#if src_libraryBusy.has(sourceResultKey(m) ?? "")}
                    <span class="cardActionSpinner"></span>
                  {:else if isInLibrary(m)}
                    <Check size={14} weight="bold" aria-hidden="true" />
                  {:else}
                    <Plus size={14} weight="bold" aria-hidden="true" />
                  {/if}
                </button>
              {/if}
            </div>
          {/each}
          {#if src_hideSavedResults && src_visibleResults.length === 0}
            <p class="savedResultsHiddenHint">{t("browse.source.allVisibleResultsSaved")}</p>
          {/if}
          {#if src_hasNextPage}
            {#if src_loadMoreError}
              <div class="showMoreCell">
                <p class="loadMoreError">{src_loadMoreError}</p>
                <button class="showMoreBtn" onclick={srcLoadNextPage}>{t("common.retry")}</button>
              </div>
            {:else}
              {#key src_currentPage}
                <div class="showMoreCell" use:observeLoadMore aria-live="polite">
                  {#if src_loadingMore}
                    <span class="loadMoreStatus">{t("common.loading")}</span>
                  {/if}
                </div>
              {/key}
            {/if}
          {/if}
        </div>
      {:else if src_browseError}
        <div class="empty">
          <p class="emptyText">{t("browse.source.loadErrorTitle")}</p>
          <p class="emptyHint">{src_browseError}</p>
          <button
            class="searchBtn"
            style="margin-top:var(--sp-3)"
            onclick={() => src_activeSource && srcFetchBrowse(src_activeSource, src_browseType, src_submitted || undefined, 1, src_appliedFilters)}
          >
            {t("common.retry")}
          </button>
        </div>
      {:else if !src_loadingBrowse}
        <div class="empty">
          <p class="emptyText">{t("browse.common.noResults")}</p>
          <p class="emptyHint">{t("browse.source.noResultsHint")}</p>
        </div>
      {/if}
    {/if}
  </div>
</div>

{#if src_quickAddTarget}
  <div
    class="quickAddBackdrop"
    role="presentation"
    onpointerdown={(event) => {
      if (event.target === event.currentTarget && !src_quickAddBusy) srcCloseQuickAdd();
    }}
  >
    <section
      class="quickAddDialog"
      use:focusTrap
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-quick-add-title"
      tabindex="-1"
      onkeydown={(event) => { if (event.key === "Escape" && !src_quickAddBusy) srcCloseQuickAdd(); }}
    >
      <header class="quickAddHeader">
        <div class="quickAddHeading">
          <h2 id="source-quick-add-title">{t("browse.source.quickAddTitle")}</h2>
          <p>{t("browse.source.quickAddSubtitle", { title: src_quickAddTarget.title })}</p>
        </div>
        <button class="quickAddClose" type="button" disabled={src_quickAddBusy} onclick={() => srcCloseQuickAdd()} aria-label={t("common.cancel")}>×</button>
      </header>

      {#if src_quickAddLoading}
        <div class="quickAddStatus"><span class="cardActionSpinner"></span>{t("common.loading")}</div>
      {:else}
        <div class="quickAddOptions">
          <button class="quickAddOption quickAddSavedOption" type="button" disabled={src_quickAddBusy} onclick={() => void srcSaveQuickAdd(null)}>
            <span class="quickAddOptionIcon">✓</span>
            <span class="quickAddOptionText">
              <strong>{t("browse.source.quickAddSavedAll")}</strong>
              <small>{t("browse.source.quickAddSavedDescription")}</small>
            </span>
            {#if src_quickAddBusy}<span class="cardActionSpinner"></span>{:else}<span class="quickAddChevron">›</span>{/if}
          </button>

          <div class="quickAddFolderHeading">{t("browse.source.quickAddFolders")}</div>
          {#if src_quickAddFolders.length}
            {#each src_quickAddFolders as folder (folder.id)}
              <button class="quickAddOption" type="button" disabled={src_quickAddBusy} onclick={() => void srcSaveQuickAdd(folder.id)}>
                <span class="quickAddOptionIcon">▰</span>
                <span class="quickAddOptionText">
                  <strong>{quickAddFolderPath(folder, src_quickAddFolders)}</strong>
                  <small>{t("browse.source.quickAddFolderDescription")}</small>
                </span>
                <span class="quickAddChevron">›</span>
              </button>
            {/each}
          {:else}
            <p class="quickAddNoFolders">{t("browse.source.quickAddNoFolders")}</p>
          {/if}
        </div>
      {/if}

      {#if src_quickAddError}
        <p class="quickAddError" role="alert">{src_quickAddError}</p>
        <button class="quickAddRetry" type="button" disabled={src_quickAddBusy || src_quickAddLoading} onclick={() => void srcLoadQuickAddFolders()}>{t("common.retry")}</button>
      {/if}

      <footer class="quickAddFooter">
        <button class="quickAddCancel" type="button" disabled={src_quickAddBusy} onclick={() => srcCloseQuickAdd()}>{t("common.cancel")}</button>
      </footer>
    </section>
  </div>
{/if}

{#if ctx_source}
  {@const isPinned = pinnedIds.includes(ctx_source.id)}
  <ContextMenu
    x={ctx_x}
    y={ctx_y}
    onClose={closeCtx}
    items={[
      {
        label: isPinned ? t("browse.source.unpin") : t("browse.source.pin"),
        icon: isPinned ? PushPinSlash : PushPin,
        onClick: () => { togglePinnedSource(ctx_source!.id); },
      },
      { separator: true },
      {
        label: t("browse.source.browse"),
        icon: ArrowRight,
        onClick: () => { srcSelectSource(ctx_source!); },
      },
    ]}
  />
{/if}

<style>
  .splitRoot          { flex: 1; display: flex; overflow: hidden; }
  .splitSidebar       { width: 180px; flex-shrink: 0; border-right: 1px solid var(--border-dim); overflow: hidden; display: flex; flex-direction: column; }
  .splitLoading       { flex: 1; display: flex; align-items: center; justify-content: center; padding: var(--sp-6); }
  .splitList          { flex: 1; overflow-y: auto; padding: var(--sp-1); scrollbar-width: thin; scrollbar-color: var(--border-dim) transparent; }
  .localSourceIcon    { width: 20px; height: 20px; border-radius: var(--radius-sm); background: var(--accent-muted); border: 1px solid var(--accent-dim); display: flex; align-items: center; justify-content: center; color: var(--accent-fg); flex-shrink: 0; }
  .localDivider       { height: 1px; background: var(--border-dim); margin: var(--sp-1) var(--sp-2); }
  .splitItem          { display: flex; align-items: center; gap: var(--sp-2); width: 100%; padding: 7px var(--sp-3); border-radius: var(--radius-md); border: 1px solid transparent; background: none; text-align: left; cursor: pointer; transition: background var(--t-fast), border-color var(--t-fast); }
  .splitItem:hover    { background: var(--bg-raised); border-color: var(--border-dim); }
  .splitItemActive    { background: var(--accent-muted); border-color: var(--accent-dim); }
  .splitItemActive:hover { background: var(--accent-muted); }
  .splitItemSource    { gap: var(--sp-2); }
  .splitItemLabel     { font-size: var(--text-xs); color: var(--text-muted); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .splitItemActive .splitItemLabel { color: var(--accent-fg); font-weight: var(--weight-medium); }
  .splitEmpty         { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); padding: var(--sp-3); margin: 0; }
  .sectionLabel       { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wider); text-transform: uppercase; padding: var(--sp-2) var(--sp-3) var(--sp-1); margin: 0; }
  .pinIndicator       { display: flex; align-items: center; color: var(--accent-fg); opacity: 0.7; flex-shrink: 0; margin-left: auto; margin-right: 2px; }
  .sourceLang         { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); margin-left: auto; margin-right: 4px; }
  .nsfwBadge          { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); color: var(--color-error); background: var(--color-error-bg, rgba(180,60,60,0.08)); border: 1px solid rgba(180,60,60,0.25); border-radius: var(--radius-sm); padding: 1px 5px; margin-left: auto; flex-shrink: 0; }
  .splitContent       { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
  .splitContentHeader { display: flex; align-items: center; justify-content: space-between; padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; gap: var(--sp-2); }
  .splitSourceTitle   { display: flex; align-items: center; gap: var(--sp-2); flex: 1; min-width: 0; }
  .splitContentTitle  { font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: var(--tracking-tight); }
  .splitResultCount   { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); flex-shrink: 0; }
  :global(.splitSourceIcon) { width: 20px; height: 20px; border-radius: var(--radius-sm); object-fit: cover; flex-shrink: 0; background: var(--bg-raised); }
  :global(.splitSourceIcon.ext-icon-fallback) { border-radius: var(--radius-sm); border: none; }
  .sourceBrowseBar    { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-2) var(--sp-4); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; }
  .searchBar          { display: flex; align-items: center; gap: var(--sp-2); background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-lg); padding: var(--sp-2) var(--sp-3); transition: border-color var(--t-base); }
  .searchBar:focus-within { border-color: var(--border-strong); }
  .searchIcon         { color: var(--text-faint); flex-shrink: 0; }
  .searchInput        { flex: 1; background: none; border: none; outline: none; font-size: var(--text-sm); color: var(--text-primary); min-width: 0; }
  .searchInput::placeholder { color: var(--text-faint); }
  .clearBtn           { color: var(--text-faint); font-size: 16px; line-height: 1; background: none; border: none; cursor: pointer; padding: 2px; transition: color var(--t-base); }
  .clearBtn:hover     { color: var(--text-muted); }
  .searchBtn          { padding: 6px 14px; border-radius: var(--radius-md); border: 1px solid var(--border-dim); background: var(--bg-raised); font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); color: var(--text-muted); cursor: pointer; transition: background var(--t-base), color var(--t-base), border-color var(--t-base); flex-shrink: 0; }
  .searchBtn:hover:not(:disabled) { background: var(--bg-overlay); color: var(--text-secondary); border-color: var(--border-strong); }
  .searchBtn:disabled { opacity: 0.4; cursor: default; }
  .nativeFilterBar    { display: flex; align-items: center; gap: var(--sp-2); min-width: 0; max-width: 100%; flex-shrink: 0; margin-left: auto; }
  .filterToggle       { display: inline-flex; align-items: center; gap: var(--sp-2); padding: 5px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .filterToggle:hover:not(:disabled), .filterToggleActive { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .filterToggle:disabled { opacity: .5; cursor: default; }
  .filterCount         { color: var(--text-faint); font-size: 10px; }
  .filterChevron       { opacity: .7; }
  .filterTinySpinner   { width: 9px; height: 9px; border: 1px solid var(--border-strong); border-top-color: var(--accent-fg); border-radius: 50%; animation: anim-spin .8s linear infinite; }
  .filterLoadError     { max-width: min(220px, 28vw); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--color-error); font-size: var(--text-xs); }
  .filterRetry         { border: 0; background: none; color: var(--accent-fg); font-size: var(--text-xs); cursor: pointer; }
  .filterHint          { color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); }
  .nativeFilterPanel   { flex-shrink: 0; max-height: 300px; overflow: auto; padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--border-dim); background: var(--bg-surface); }
  .nativeFilterActions { display: flex; align-items: center; justify-content: flex-end; gap: var(--sp-2); padding-top: var(--sp-3); margin-top: var(--sp-2); border-top: 1px solid var(--border-dim); }
  .filterReset, .filterApply { border-radius: var(--radius-md); padding: 5px 11px; font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .filterReset { border: 1px solid var(--border-dim); background: none; color: var(--text-muted); }
  .filterApply { border: 1px solid var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); }
  .filterApply:disabled { opacity: .4; cursor: default; }
  .recentSourceSearches { flex-shrink: 0; padding: 0 var(--sp-4) var(--sp-2); }
  .recentSourceSearchesHeader { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); }
  .recentSourceSearchesTitle { color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .recentSourceSearchesClear { border: 0; background: none; color: var(--text-faint); font-size: var(--text-2xs); cursor: pointer; }
  .recentSourceSearchesClear:hover { color: var(--text-secondary); }
  .recentSourceSearchesList { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
  .recentSourceSearchItem { display: flex; align-items: center; min-width: 0; max-width: 220px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); }
  .recentSourceSearchApply { min-width: 0; overflow: hidden; padding: 5px 8px; border: 0; background: none; color: var(--text-secondary); font-size: var(--text-xs); text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  .recentSourceSearchRemove { flex-shrink: 0; padding: 3px 6px; border: 0; border-left: 1px solid var(--border-dim); border-radius: 0 var(--radius-md) var(--radius-md) 0; background: none; color: var(--text-faint); font-size: 13px; cursor: pointer; }
  .recentSourceSearchRemove:hover { color: var(--color-error); background: var(--bg-overlay); }
  .sourceModeBar       { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--sp-2); padding: 0 var(--sp-4) var(--sp-2); flex-shrink: 0; }
  .sourceModeTabs      { display: flex; align-items: center; gap: 3px; }
  .sourceModeTab       { padding: 5px 10px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: none; color: var(--text-muted); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .sourceModeTabActive { background: var(--accent-muted); border-color: var(--accent-dim); color: var(--accent-fg); }
  .hideSavedToggle     { padding: 5px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: none; color: var(--text-faint); font-size: var(--text-2xs); cursor: pointer; }
  .hideSavedToggleActive { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .savedSearchesPanel  { flex-shrink: 0; padding: 0 var(--sp-4) var(--sp-2); }
  .savedSearchesHeader { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--sp-2); }
  .savedSearchesTitle  { color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .saveSearchControls  { display: flex; gap: 5px; min-width: 0; }
  .savedSearchNameInput, .savedSearchRenameInput { min-width: 120px; width: 170px; padding: 5px 8px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-primary); font-size: var(--text-xs); }
  .savedSearchNameInput:focus, .savedSearchRenameInput:focus { outline: none; border-color: var(--border-strong); }
  .saveSearchButton, .savedSearchSmallButton { padding: 5px 8px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-muted); font-size: var(--text-2xs); cursor: pointer; }
  .saveSearchButton:disabled, .savedSearchSmallButton:disabled { opacity: .4; cursor: default; }
  .savedSearchList     { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
  .savedSearchRow      { display: flex; align-items: center; gap: 3px; min-width: 0; padding: 3px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); }
  .savedSearchApply    { display: flex; flex-direction: column; gap: 1px; min-width: 70px; max-width: 170px; padding: 2px 5px; background: none; border: 0; text-align: left; cursor: pointer; }
  .savedSearchName     { overflow: hidden; color: var(--text-secondary); font-size: var(--text-xs); text-overflow: ellipsis; white-space: nowrap; }
  .savedSearchSummary  { overflow: hidden; color: var(--text-faint); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
  .savedSearchSmallButton { padding: 4px 5px; }
  .savedSearchDelete   { color: var(--color-error); }
  .cardShell           { position: relative; min-width: 0; }
  .cardLibraryAction   { position: absolute; z-index: 3; top: 7px; right: 7px; display: flex; align-items: center; justify-content: center; width: 27px; height: 27px; border: 1px solid var(--border-base); border-radius: 50%; background: var(--bg-overlay); color: var(--text-primary); box-shadow: 0 2px 8px #0008; cursor: pointer; }
  :global(.cardLibraryAction > svg) { display: block; flex-shrink: 0; }
  .cardLibraryActionSaved { color: var(--accent-fg); border-color: var(--accent-dim); }
  .cardLibraryAction:disabled { opacity: .45; cursor: wait; }
  .cardActionSpinner   { width: 11px; height: 11px; border: 1px solid currentColor; border-top-color: transparent; border-radius: 50%; animation: anim-spin .8s linear infinite; }
  .savedResultsHiddenHint { grid-column: 1 / -1; margin: 0; padding: var(--sp-5); text-align: center; color: var(--text-faint); font-size: var(--text-xs); }
  .tagGrid            { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: var(--sp-4); padding: var(--sp-4); overflow-y: auto; flex: 1; align-content: start; }
  .card               { background: none; border: none; padding: 0; cursor: pointer; text-align: left; display: flex; flex-direction: column; gap: var(--sp-2); }
  .coverWrap          { position: relative; aspect-ratio: 2/3; border-radius: var(--radius-md); clip-path: inset(0 round var(--radius-md)); background: var(--bg-raised); border: 1px solid var(--border-dim); }
  .cardTitle          { font-size: var(--text-sm); color: var(--text-secondary); line-height: var(--leading-snug); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .inLibBadge         { position: absolute; top: var(--sp-2); left: var(--sp-2); font-family: var(--font-ui); font-size: 9px; letter-spacing: var(--tracking-wide); background: var(--accent-muted); color: var(--accent-fg); border: 1px solid var(--accent-dim); border-radius: var(--radius-sm); padding: 1px 5px; }
  .showMoreCell       { grid-column: 1 / -1; display: flex; justify-content: center; padding: var(--sp-2) 0; }
  .showMoreBtn        { display: inline-flex; align-items: center; gap: var(--sp-1); padding: 5px 12px; border-radius: var(--radius-md); border: 1px solid var(--border-dim); background: none; font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); color: var(--text-muted); cursor: pointer; transition: background var(--t-base), color var(--t-base), border-color var(--t-base); }
  .showMoreBtn:hover:not(:disabled) { background: var(--bg-raised); color: var(--text-secondary); border-color: var(--border-strong); }
  .showMoreBtn:disabled { opacity: 0.4; cursor: default; }
  .loadMoreStatus     { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); padding: var(--sp-2); }
  .loadMoreError      { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--color-error); margin: 0; text-align: center; }
  .skCard             { display: flex; flex-direction: column; gap: var(--sp-2); }
  .skeleton           { position: relative; overflow: hidden; border-radius: var(--radius-sm); background: var(--bg-raised); }
  .skeleton::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--bg-overlay, color-mix(in srgb, var(--bg-raised) 80%, var(--text-primary) 6%)), transparent); transform: translateX(-100%); animation: gpu-shimmer 1.6s ease-in-out infinite; }
  .skCover            { aspect-ratio: 2/3; width: 100%; border-radius: var(--radius-md); }
  .skTitle            { height: 10px; width: 80%; }
  .empty              { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-2); padding: var(--sp-8); }
  .emptyIcon          { color: var(--text-faint); opacity: 0.5; }
  .emptyText          { font-size: var(--text-sm); color: var(--text-muted); font-weight: var(--weight-medium); margin: 0; }
  .emptyHint          { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); margin: 0; }
  @keyframes anim-spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
  .anim-spin          { animation: anim-spin 0.8s linear infinite; }
  .quickAddBackdrop { position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; padding: var(--sp-4); background: #0009; }
  .quickAddDialog { display: flex; flex-direction: column; width: min(460px, 100%); max-height: min(82vh, 640px); overflow: hidden; border: 1px solid var(--border-strong); border-radius: var(--radius-lg); background: var(--bg-base); box-shadow: 0 18px 64px #0009; }
  .quickAddHeader { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-4); border-bottom: 1px solid var(--border-dim); }
  .quickAddHeading { min-width: 0; }
  .quickAddHeading h2 { margin: 0; color: var(--text-primary); font-size: var(--text-md); font-weight: var(--weight-semibold); }
  .quickAddHeading p { margin: 4px 0 0; color: var(--text-muted); font-size: var(--text-xs); line-height: var(--leading-snug); overflow-wrap: anywhere; }
  .quickAddClose { flex-shrink: 0; width: 28px; height: 28px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-muted); font-size: 19px; line-height: 1; cursor: pointer; }
  .quickAddClose:disabled { opacity: .35; cursor: wait; }
  .quickAddOptions { display: flex; flex-direction: column; gap: 6px; padding: var(--sp-4); overflow-y: auto; }
  .quickAddOption { display: flex; align-items: center; gap: var(--sp-3); width: 100%; min-width: 0; padding: 10px 11px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-primary); text-align: left; cursor: pointer; transition: background var(--t-base), border-color var(--t-base); }
  .quickAddOption:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-overlay); }
  .quickAddOption:disabled { opacity: .45; cursor: wait; }
  .quickAddSavedOption { border-color: var(--accent-dim); background: var(--accent-muted); }
  .quickAddOptionIcon { display: grid; place-items: center; flex-shrink: 0; width: 30px; height: 30px; border-radius: var(--radius-sm); background: var(--bg-overlay); color: var(--accent-fg); font-size: var(--text-sm); }
  .quickAddOptionText { display: flex; flex: 1; flex-direction: column; min-width: 0; gap: 2px; }
  .quickAddOptionText strong { color: var(--text-primary); font-size: var(--text-sm); font-weight: var(--weight-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .quickAddOptionText small { color: var(--text-faint); font-size: var(--text-2xs); line-height: var(--leading-snug); }
  .quickAddChevron { flex-shrink: 0; color: var(--text-faint); font-size: 21px; }
  .quickAddFolderHeading { margin: var(--sp-2) 0 0; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .quickAddNoFolders { margin: 0; padding: 8px 2px; color: var(--text-faint); font-size: var(--text-xs); }
  .quickAddStatus { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-5); color: var(--text-muted); font-size: var(--text-xs); }
  .quickAddError { margin: 0 var(--sp-4); padding: 9px 10px; border: 1px solid color-mix(in srgb, var(--color-error) 35%, var(--border-dim)); border-radius: var(--radius-sm); color: var(--color-error); background: color-mix(in srgb, var(--color-error) 7%, var(--bg-base)); font-size: var(--text-xs); overflow-wrap: anywhere; }
  .quickAddRetry { align-self: flex-start; margin: 8px var(--sp-4) 0; padding: 5px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-secondary); font-size: var(--text-xs); cursor: pointer; }
  .quickAddFooter { display: flex; justify-content: flex-end; padding: var(--sp-3) var(--sp-4); border-top: 1px solid var(--border-dim); }
  .quickAddCancel { padding: 7px 14px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-secondary); font-size: var(--text-xs); cursor: pointer; }
  .quickAddCancel:disabled { opacity: .4; cursor: wait; }
</style>
