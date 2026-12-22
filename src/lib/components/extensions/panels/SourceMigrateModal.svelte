<script lang="ts">
  import { titleSimilarity } from "#lib/core/titles.ts";
  import { X, MagnifyingGlass, CircleNotch, ArrowRight, Check, Warning, Sparkle, Swap } from "phosphor-svelte";
  import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
  import { migrateMedia, hasBookmarks, carryOverPrefs, carryOverBookmarks } from "#lib/components/shared/manga/lib/migrateMedia.ts";
  import type { MigrationJob, MigrationItem } from "#lib/server-adapters/tsunagu/library.ts";
  import Thumbnail     from "#lib/components/shared/manga/Thumbnail.svelte";
  import ExtensionIcon from "#lib/components/extensions/ExtensionIcon.svelte";
  import { resolvedCover } from "#lib/core/cover/coverResolver.ts";
  import { mergeSourceMigrationCandidates, preferredSourceMigrationCandidate, shouldFetchNextSourceMigrationPage, groupSourceMigrationSearchTasks, MAX_CONCURRENT_SOURCE_MIGRATION_SEARCH_SOURCES, type SourceMigrationCandidate } from "#lib/components/extensions/lib/sourceMigrationCandidates.ts";

  import { addToast }        from "#lib/state/notifications.svelte.ts";
  import { t }               from "#lib/i18n/index.svelte.ts";
  import { settingsState }  from "#lib/state/settings.svelte.ts";
  import type { Manga, Source } from "#lib/types/index.ts";
  import type { PreviewChapter } from "#lib/server-adapters/types.ts";
  import { canonicalLang, langBadge, LANG_ALL } from "#lib/core/lang.ts";
  import { filterSourcesByGlobalLanguages, normalizeGlobalSourceLanguageSettings, orderSourcesByGlobalLanguage } from "#lib/components/browse/lib/sourceParticipation.ts";
  import { toBrowseManga, toSource } from "#lib/components/browse/lib/searchFilter.ts";
  import type { LibraryManga }          from "#lib/components/extensions/lib/extensionLibrary.ts";
  import { canCloseSourceMigration, createSourceMigrationCarryoverTracker, isSourceMigrationJobForGroup, sourceMigrationJobMatchesResume, isSourceMigrationDraftFor, isSourceMigrationJobResumeFor, revalidateSourceMigrationDraft, sourceMigrationTaskKey, type SourceMigrationDraft, type SourceMigrationChapterSnapshot, type SourceMigrationJobResume, type SourceMigrationReviewedItem } from "#lib/components/extensions/lib/sourceMigrationDraft.ts";

  interface Props {
    sourceId:      string;
    sourceName:    string;
    sourceIconUrl: string;
    contentType?:  string | null;
    manga:         LibraryManga[];
    initialDraft?: SourceMigrationDraft | null;
    initialJobResume?: SourceMigrationJobResume | null;
    blockedByOtherSnapshot?: boolean;
    onPersistState: (draft: SourceMigrationDraft | null, jobResume: SourceMigrationJobResume | null) => void | Promise<void>;
    onOpenGlobalSearch?: (draft: SourceMigrationDraft) => void | Promise<void>;
    onClose:       (draft: SourceMigrationDraft | null, jobResume: SourceMigrationJobResume | null) => void;
    onDone:        () => void;
  }
  let { sourceId, sourceName, sourceIconUrl, contentType = null, manga, initialDraft = null, initialJobResume = null, blockedByOtherSnapshot = false, onPersistState, onOpenGlobalSearch, onClose, onDone }: Props = $props();
  const originalSourceId = initialJobResume?.sourceId ?? sourceId;
  const originalSourceName = initialJobResume?.originSourceName ?? sourceName;
  const originalSourceIconUrl = initialJobResume?.originSourceIconUrl ?? sourceIconUrl;

  type Phase = "pick-target" | "review" | "migrating" | "done";

  interface EntryResult {
    manga:      LibraryManga;
    match:      Manga | null;
    options:    SourceMigrationCandidate[];
    selectedSource: Source | null;
    excluded:   boolean;
    chapters:   PreviewChapter[];
    similarity: number;
    status:     "pending" | "searching" | "found" | "no-match" | "migrating" | "migrated" | "failed" | "skipped";
    manualSelection: boolean;
    error?:     string;
  }


  function buildDraft(): SourceMigrationDraft | null {
    // Once a server job has started, the backend is the source of truth for progress.
    if (phase === "migrating" || phase === "done" || reviewDraftForJob || interruptedJob) return null;
    return {
      version: 1,
      sourceId: originalSourceId,
      mangaIds: manga.map(item => item.id),
      phase,
      selectedTargetIds: [...selectedTargetIds],
      selectedLang,
      completedTaskKeys: [...completedSearchTaskKeys],
      entries: entries.map(entry => ({
        mediaId: entry.manga.id,
        options: entry.options.map(option => ({
          ...option,
          manga: { ...option.manga },
          source: { ...option.source },
        })),
        selectedSourceId: entry.selectedSource?.id ?? null,
        selectedExternalId: entry.match?.sourceEntryId ?? null,
        manualSelection: entry.manualSelection,
        excluded: entry.excluded,
      })),
    };
  }

  function buildJobResume(): SourceMigrationJobResume | null {
    if (!activeReviewedItems.length || !reviewDraftForJob) return null;
    return {
      version: 1,
      sourceId: reviewDraftForJob.sourceId,
      mangaIds: [...reviewDraftForJob.mangaIds],
      jobId: serverJobId,
      previousJobId,
      reviewedItems: activeReviewedItems.map(item => ({ ...item })),
      reviewDraft: reviewDraftForJob,
      originSourceName: originalSourceName,
      originSourceIconUrl: originalSourceIconUrl,
      carriedMediaIds: carryover.snapshot(),
      oldChaptersByMediaId: Object.fromEntries(
        [...oldChapters].map(([mediaId, chapters]) => [mediaId, chapters.map(({ id, number }) => ({ id, number }))]),
      ),
    };
  }

  function publishPersistence(): Promise<void> {
    const draft = !reviewDraftForJob && !interruptedJob && (phase === "review" || phase === "pick-target") ? buildDraft() : null;
    return Promise.resolve(onPersistState(draft, buildJobResume())).catch(error => {
      console.warn("Could not persist source migration state", error);
    });
  }

  function schedulePersistence(): void {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = null;
      publishPersistence();
    }, 300);
  }

  function close(): void {
    // A backend job survives unmounting and can be reattached on reopen. The legacy
    // client-driven fallback cannot, so keep its modal mounted until it completes.
    if (!canCloseSourceMigration(phase, serverRun)) return;
    searchAbort?.abort();
    onClose(buildDraft(), buildJobResume());
  }

  function onKey(e: KeyboardEvent) { if (e.key === "Escape") close(); }

  let phase: Phase              = $state("pick-target");
  let allSources: Source[]      = $state([]);
  let loadingSources            = $state(true);
  let targetSources: Source[]   = $state([]);
  let selectedTargetIds         = $state<string[]>([]);
  let migrationTargetSourceIds  = $state<string[]>([]);
  let matchPickerIndex          = $state<number | null>(null);
  let searchAbort: AbortController | null = null;
  let searchRun = 0;
  let selectedLang              = $state(LANG_ALL);
  let langStripEl: HTMLDivElement | undefined = $state();
  let langStripOverflow = $state(false);

  let entries: EntryResult[]    = $state([]);
  let serverJobId = $state<string | null>(initialJobResume?.jobId ?? null);
  let previousJobId = $state<string | null>(initialJobResume?.previousJobId ?? initialJobResume?.jobId ?? null);
  let activeReviewedItems: SourceMigrationReviewedItem[] = $state(initialJobResume?.reviewedItems.map(item => ({ ...item })) ?? []);
  let reviewDraftForJob: SourceMigrationDraft | null = $state(initialJobResume?.reviewDraft ?? null);
  let interruptedJob = $state(false);
  let resumeConflict = $state(false);
  let persistTimer: ReturnType<typeof setTimeout> | null = null;
  const oldChapters = new Map<string, SourceMigrationChapterSnapshot[]>(
    Object.entries(initialJobResume?.oldChaptersByMediaId ?? {}).map(([mediaId, chapters]) => [mediaId, chapters.map(chapter => ({ ...chapter }))]),
  );
  let searchProgress            = $state({ done: 0, total: 0 });
  let migrateProgress           = $state({ done: 0, total: 0, failed: 0, skipped: 0 });
  let cancellingItemIds          = $state<string[]>([]);
  let retryingItemIds             = $state<string[]>([]);
  let carryoverRunningIds         = $state<string[]>([]);
  let carriedMediaIds             = $state<string[]>([...(initialJobResume?.carriedMediaIds ?? [])]);
  let completedSearchTaskKeys: string[] = [];

  const availableLangs = $derived.by(() => {
    const langs = Array.from(new Set<string>(allSources.map(s => s.lang))).sort();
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
  const visibleSources = $derived(
    selectedLang === LANG_ALL ? allSources : allSources.filter(s => s.lang === selectedLang)
  );
  const selectedSources = $derived(allSources.filter(source => selectedTargetIds.includes(source.id)));

  const foundCount   = $derived(entries.filter(e => e.status === "found").length);
  const noMatchCount = $derived(entries.filter(e => e.status === "no-match").length);
  const migratedCount = $derived(entries.filter(e => e.status === "migrated").length);
  const failedCount  = $derived(entries.filter(e => e.status === "failed").length);
  const skippedCount = $derived(entries.filter(e => e.status === "skipped").length);

  $effect(() => {
    tsunagu.installedExtensions()
      .then(exts => {
        const globalLanguages = normalizeGlobalSourceLanguageSettings(
          settingsState.settings.enabledExtensionLangs,
          settingsState.settings.extensionLanguageOrder,
        );
        allSources = orderSourcesByGlobalLanguage(
          filterSourcesByGlobalLanguages(
            exts
              .filter(e => e.installed && e.id !== sourceId && (!contentType || e.contentType === contentType))
              .map(toSource),
            globalLanguages.enabledExtensionLangs,
          ),
          globalLanguages.extensionLanguageOrder,
        );
        const langs = new Set(allSources.map(s => s.lang));
        if (isSourceMigrationJobResumeFor(initialJobResume, sourceId, manga.map(item => item.id))) {
          restoreReviewDraft(initialJobResume.reviewDraft);
          activeReviewedItems = initialJobResume.reviewedItems.map(item => ({ ...item }));
          reviewDraftForJob = initialJobResume.reviewDraft;
          serverJobId = initialJobResume.jobId;
          previousJobId = initialJobResume.previousJobId;
          if (initialJobResume.jobId || initialJobResume.previousJobId) {
            resumeConflict = true;
          }
        } else if (isSourceMigrationDraftFor(initialDraft, sourceId, manga.map(item => item.id))) {
          const restored = revalidateSourceMigrationDraft(initialDraft, allSources);
          selectedLang = langs.has(restored.selectedLang) ? restored.selectedLang : LANG_ALL;
          selectedTargetIds = restored.selectedTargetIds;
          if (restored.phase === "review" && restored.selectedTargetIds.length > 0) {
            const targets = allSources.filter(source => restored.selectedTargetIds.includes(source.id));
            targetSources = targets;
            void startSearch(targets, restored);
          }
        } else {
          // "All" means all variants enabled in Global Search settings, never every installed locale.
          selectedLang = LANG_ALL;
        }
      })
      .catch(console.error)
      .finally(() => { loadingSources = false; });

    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); searchAbort?.abort(); searchRun++; };
  });

  function restoreReviewDraft(draft: SourceMigrationDraft, job?: MigrationJob | null) {
    const restored = revalidateSourceMigrationDraft(draft, allSources);
    const mangaById = new Map(manga.map(item => [item.id, item]));
    const savedById = new Map(restored.entries.map(entry => [entry.mediaId, entry]));
    const jobById = new Map((job?.items ?? []).map(item => [item.mediaId, item]));
    selectedLang = restored.selectedLang;
    selectedTargetIds = restored.selectedTargetIds;
    migrationTargetSourceIds = [...new Set(
      (initialJobResume?.reviewedItems ?? []).map(item => item.toExtensionId),
    )];
    if (migrationTargetSourceIds.length) {
      targetSources = allSources.filter(source => migrationTargetSourceIds.includes(source.id));
    } else {
      targetSources = allSources.filter(source => selectedTargetIds.includes(source.id));
    }
    entries = manga.map(item => {
      const saved = savedById.get(item.id);
      const allowed = new Map(restored.selectedTargetIds.map(id => [id, allSources.find(source => source.id === id)]));
      const options = (saved?.options ?? [])
        .filter(option => allowed.has(option.source.id) && allowed.get(option.source.id))
        .map(option => ({ ...option, source: allowed.get(option.source.id)! }));
      const selected = saved?.selectedSourceId && saved.selectedExternalId
        ? options.find(option =>
            option.source.id === saved.selectedSourceId &&
            option.manga.sourceEntryId === saved.selectedExternalId,
          )
        : undefined;
      const jobItem = jobById.get(item.id);
      let status: EntryResult["status"] = saved?.excluded || !selected ? "no-match" : "found";
      if (jobItem?.state === "MIGRATED") status = "migrated";
      else if (jobItem?.state === "FAILED") status = "failed";
      else if (jobItem?.state === "SKIPPED") status = "skipped";
      else if (jobItem?.state === "MIGRATING" && job?.running) status = "migrating";
      else if (jobItem?.state === "PENDING" && job?.running) status = "pending";
      return {
        manga: item,
        match: selected?.manga ?? null,
        options,
        selectedSource: selected?.source ?? null,
        excluded: saved?.excluded ?? false,
        chapters: [],
        similarity: selected?.similarity ?? options[0]?.similarity ?? 0,
        status,
        manualSelection: saved?.manualSelection ?? false,
        error: jobItem?.error ?? undefined,
      };
    });
    searchProgress = { done: restored.completedTaskKeys.length, total: restored.mangaIds.length * restored.selectedTargetIds.length };
    phase = "review";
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

  function toggleTargetSource(sourceId: string) {
    selectedTargetIds = selectedTargetIds.includes(sourceId)
      ? selectedTargetIds.filter(id => id !== sourceId)
      : [...selectedTargetIds, sourceId];
    schedulePersistence();
  }

  function toggleVisibleSources() {
    const visibleIds = visibleSources.map(source => source.id);
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedTargetIds.includes(id));
    selectedTargetIds = allVisibleSelected
      ? selectedTargetIds.filter(id => !visibleIds.includes(id))
      : [...new Set([...selectedTargetIds, ...visibleIds])];
    schedulePersistence();
  }

  async function openGlobalSearch(targets: Source[] = selectedSources) {
    const uniqueTargets = [...new Map(targets.map(source => [source.id, source])).values()];
    if (!uniqueTargets.length || blockedByOtherSnapshot || resumeConflict || interruptedJob || reviewDraftForJob) return;
    const currentDraft = buildDraft();
    if (!currentDraft) return;

    const targetIds = uniqueTargets.map(source => source.id);
    const savedByMediaId = new Map(currentDraft.entries.map(entry => [entry.mediaId, entry]));
    const draft: SourceMigrationDraft = {
      ...currentDraft,
      phase: "review",
      selectedTargetIds: targetIds,
      // Global Search chooses one candidate at a time. Completing this matrix
      // prevents the restored review modal from repeating the old batch fan-out.
      completedTaskKeys: manga.flatMap(item => targetIds.map(targetId => sourceMigrationTaskKey(item.id, targetId))),
      entries: manga.map(item => savedByMediaId.get(item.id) ?? ({
        mediaId: item.id,
        options: [],
        selectedSourceId: null,
        selectedExternalId: null,
        manualSelection: false,
        excluded: false,
      })),
    };

    await Promise.resolve(onPersistState(draft, null));
    if (onOpenGlobalSearch) await onOpenGlobalSearch(draft);
    else await startSearch(uniqueTargets, currentDraft);
  }

  async function searchMissingGlobally() {
    if (!entries.some(entry => entry.status === "no-match" && !entry.excluded)) return;
    await openGlobalSearch(targetSources.length ? targetSources : selectedSources);
  }

  async function startSearch(targets: Source[], draft: SourceMigrationDraft | null = null) {
    const uniqueTargets = [...new Map(targets.map(source => [source.id, source])).values()];
    if (!uniqueTargets.length) return;

    searchAbort?.abort();
    const ctrl = new AbortController();
    searchAbort = ctrl;
    const run = ++searchRun;
    targetSources = uniqueTargets;
    selectedTargetIds = uniqueTargets.map(source => source.id);
    migrationTargetSourceIds = uniqueTargets.map(source => source.id);
    matchPickerIndex = null;
    phase = "review";
    schedulePersistence();

    const sourceById = new Map(uniqueTargets.map(source => [source.id, source]));
    const savedByMediaId = new Map((draft?.entries ?? []).map(entry => [entry.mediaId, entry]));
    entries = manga.map(item => {
      const saved = savedByMediaId.get(item.id);
      const options = (saved?.options ?? [])
        .filter(option => sourceById.has(option.source.id))
        .map(option => ({ ...option, source: sourceById.get(option.source.id)! }));
      const manual = saved?.manualSelection
        ? options.find(option =>
            option.source.id === saved.selectedSourceId &&
            option.manga.sourceEntryId === saved.selectedExternalId,
          )
        : undefined;
      const automatic = saved?.excluded ? null : preferredSourceMigrationCandidate(options);
      const selected = manual ?? automatic;
      return {
        manga: item,
        match: selected?.manga ?? null,
        options,
        selectedSource: selected?.source ?? null,
        excluded: saved?.excluded ?? false,
        chapters: [],
        similarity: selected?.similarity ?? options[0]?.similarity ?? 0,
        status: saved?.excluded ? "no-match" as const : selected ? "found" as const : "searching" as const,
        manualSelection: !!manual,
      };
    });

    const optionsByEntry = entries.map(entry => [...entry.options]);
    const errorsByEntry = entries.map(() => [] as string[]);
    const completedTasks = new Set(
      (draft?.completedTaskKeys ?? []).filter(key =>
        manga.some(item => uniqueTargets.some(source => sourceMigrationTaskKey(item.id, source.id) === key)),
      ),
    );
    completedSearchTaskKeys = [...completedTasks];

    const tasks = manga.flatMap((entry, entryIndex) =>
      uniqueTargets
        .filter(source => !completedTasks.has(sourceMigrationTaskKey(entry.id, source.id)))
        .map(source => ({ entry, entryIndex, source })),
    );
    const tasksBySource = groupSourceMigrationSearchTasks(tasks);
    const totalTasks = manga.length * uniqueTargets.length;
    let sourceCursor = 0;
    let done = completedTasks.size;
    searchProgress = { done, total: totalTasks };
    const worker = async () => {
      while (!ctrl.signal.aborted && run === searchRun) {
        const queue = tasksBySource[sourceCursor++];
        if (!queue) return;
        // A worker owns one source queue at a time: no same-source requests overlap.
        for (const task of queue.tasks) {
          if (ctrl.signal.aborted || run !== searchRun) return;
          const taskKey = sourceMigrationTaskKey(task.entry.id, task.source.id);
          try {
            let page = 1;
            while (!ctrl.signal.aborted && run === searchRun) {
              const response = await tsunagu.search(task.source.id, task.entry.title, page, undefined, ctrl.signal);
              if (ctrl.signal.aborted || run !== searchRun) return;

              const candidates = response.results
                .map((result) => {
                  const destination = toBrowseManga(result, task.source.id, task.source.id, task.source.contentType);
                  destination.sourceName = task.source.displayName;
                  destination.source = {
                    id: task.source.id,
                    name: task.source.name,
                    displayName: task.source.displayName,
                    isNsfw: task.source.isNsfw,
                    iconUrl: task.source.iconUrl,
                  };
                  return {
                    manga: destination,
                    similarity: titleSimilarity(task.entry.title, result.title),
                    source: task.source,
                  };
                })
                .sort((a, b) => b.similarity - a.similarity)
                .slice(0, 8);

              // Keep the best alternatives across all fetched pages, not only the
              // best entries from the first page.
              optionsByEntry[task.entryIndex] = mergeSourceMigrationCandidates(
                optionsByEntry[task.entryIndex],
                candidates,
              );
              entries[task.entryIndex] = {
                ...entries[task.entryIndex],
                options: optionsByEntry[task.entryIndex],
              };

              if (!shouldFetchNextSourceMigrationPage(page, response.hasNextPage)) break;
              page++;
            }
            completedTasks.add(taskKey);
            completedSearchTaskKeys = [...completedTasks];
          } catch (cause: any) {
            if (ctrl.signal.aborted || cause?.name === "AbortError" || run !== searchRun) return;
            errorsByEntry[task.entryIndex].push(
              `${task.source.displayName}: ${cause?.message ?? String(cause)}`,
            );
          }

          done++;
          searchProgress = { done, total: totalTasks };
          schedulePersistence();
        }
      }
    };

    await Promise.all(Array.from(
      { length: Math.min(MAX_CONCURRENT_SOURCE_MIGRATION_SEARCH_SOURCES, tasksBySource.length) },
      () => worker(),
    ));
    if (ctrl.signal.aborted || run !== searchRun) return;

    entries = entries.map((entry, index) => {
      const options = optionsByEntry[index];
      const manual = entry.manualSelection && entry.selectedSource && entry.match
        ? options.find(option =>
            option.source.id === entry.selectedSource!.id &&
            option.manga.sourceEntryId === entry.match!.sourceEntryId,
          )
        : undefined;
      const automatic = entry.excluded ? null : preferredSourceMigrationCandidate(options);
      const selected = manual ?? automatic;
      return {
        ...entry,
        options,
        match: selected?.manga ?? null,
        selectedSource: selected?.source ?? null,
        similarity: selected?.similarity ?? options[0]?.similarity ?? 0,
        status: entry.excluded ? "no-match" : selected ? "found" : "no-match",
        error: errorsByEntry[index].length ? errorsByEntry[index].join(" · ") : undefined,
      };
    });
    schedulePersistence();
  }

  function setEntryMatch(idx: number, option: SourceMigrationCandidate) {
    entries[idx] = {
      ...entries[idx],
      match: option.manga,
      selectedSource: option.source,
      similarity: option.similarity,
      status: "found",
      excluded: false,
      manualSelection: true,
    };
    matchPickerIndex = null;
    schedulePersistence();
  }

  function excludeEntry(idx: number) {
    entries[idx] = {
      ...entries[idx],
      status: "no-match",
      match: null,
      selectedSource: null,
      excluded: true,
      manualSelection: false,
    };
    matchPickerIndex = null;
    schedulePersistence();
  }

  function changeTargetSources() {
    searchAbort?.abort();
    searchRun++;
    targetSources = [];
    migrationTargetSourceIds = [];
    matchPickerIndex = null;
    entries = [];
    completedSearchTaskKeys = [];
    searchProgress = { done: 0, total: 0 };
    phase = "pick-target";
    activeReviewedItems = [];
    reviewDraftForJob = null;
    interruptedJob = false;
    resumeConflict = false;
    serverJobId = null;
    previousJobId = null;
    schedulePersistence();
  }

  let serverRun = $state(false);
  let latestMigrationJob: MigrationJob | null = null;
  const carryover = createSourceMigrationCarryoverTracker(initialJobResume?.carriedMediaIds ?? []);
  let destroyed = false;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  $effect(() => () => {
    destroyed = true;
    if (pollTimer) clearTimeout(pollTimer);
    if (persistTimer) clearTimeout(persistTimer);
  });

  async function startMigration() {
    const resuming = interruptedJob;
    const toMigrate = entries.filter(e => e.status === "found" && e.match);
    const reviewedItems: SourceMigrationReviewedItem[] = resuming
      ? activeReviewedItems.map(item => ({ ...item }))
      : toMigrate.map(entry => ({
          mediaId: entry.manga.id,
          toExtensionId: entry.selectedSource!.id,
          toExternalId: entry.match!.sourceEntryId!,
        }));

    if (blockedByOtherSnapshot) {
      addToast({ kind: "info", title: t("extensions.migrate.otherSnapshotTitle"), body: t("extensions.migrate.otherSnapshotBody") });
      return;
    }
    if (resumeConflict) {
      addToast({ kind: "error", title: t("extensions.migrate.resumeConflictTitle"), body: t("extensions.migrate.resumeConflictBody") });
      return;
    }
    if (!reviewedItems.length) return;

    if (!resuming) {
      reviewDraftForJob = buildDraft();
      activeReviewedItems = reviewedItems;
      previousJobId = serverJobId ?? initialJobResume?.jobId ?? null;
      serverJobId = null;
    }

    serverRun = false;
    migrateProgress = resuming
      ? migrateProgress
      : { done: 0, total: reviewedItems.length, failed: 0, skipped: 0 };
    phase = "migrating";

    if (!resuming) {
      try {
        // Capture stable chapter numbers before the server moves the title. The library
        // details query is intentionally not used here because it can omit chapters.
        for (const item of reviewedItems) {
          if (!hasBookmarks(item.mediaId)) continue;
          let chapters = await tsunagu.chapters(item.mediaId).catch(() => []);
          if (chapters.length === 0) {
            chapters = await tsunagu.syncChapters(item.mediaId).catch(() => []);
          }
          if (chapters.length === 0) {
            throw new Error(t("extensions.migrate.bookmarkSnapshotFailed", { title: manga.find(entry => entry.id === item.mediaId)?.title ?? item.mediaId }));
          }
          oldChapters.set(item.mediaId, chapters.map(({ id, number }) => ({ id, number })));
        }
      } catch (error) {
        phase = "review";
        activeReviewedItems = [];
        reviewDraftForJob = null;
        addToast({
          kind: "error",
          title: t("extensions.migrate.bookmarkSnapshotTitle"),
          body: error instanceof Error ? error.message : String(error),
        });
        publishPersistence();
        return;
      }
    }

    // Persist the exact reviewed target map and chapter snapshot before dispatching
    // the server job. This also covers an app closing immediately after submission.
    await publishPersistence();

    let job: MigrationJob | null;
    try {
      job = await tsunagu.startMigration(reviewedItems);
    } catch (error) {
      phase = "review";
      serverRun = false;
      activeReviewedItems = [];
      reviewDraftForJob = null;
      serverJobId = null;
      interruptedJob = false;
      addToast({ kind: "error", title: t("extensions.migrate.failed"), body: error instanceof Error ? error.message : String(error) });
      publishPersistence();
      return;
    }
    interruptedJob = false;
    if (!job) {
      activeReviewedItems = [];
      reviewDraftForJob = null;
      publishPersistence();
      return migrateHere(toMigrate);
    }
    follow(job);
  }

  function persistOrClearMigrationResume(job: MigrationJob): void {
    const hasUnfinishedItems = job.running || job.items.some(item =>
      item.state === "PENDING" || item.state === "MIGRATING",
    );
    if (hasUnfinishedItems) {
      void publishPersistence();
      return;
    }
    const migratedIds = job.items.filter(item => item.state === "MIGRATED").map(item => item.mediaId);
    if (job.items.length > 0 &&
      job.items.every(item => item.state === "MIGRATED") &&
      migratedIds.every(id => carryover.snapshot().includes(id))) {
      activeReviewedItems = [];
      reviewDraftForJob = null;
      serverJobId = null;
      previousJobId = null;
      void Promise.resolve(onPersistState(null, null)).catch(error =>
        console.warn("Could not clear completed migration snapshot", error),
      );
    } else {
      void publishPersistence();
    }
  }

  function follow(job: MigrationJob, notify = true) {
    latestMigrationJob = job;
    serverJobId = job.id;
    previousJobId = job.id;
    if (!activeReviewedItems.length) {
      activeReviewedItems = job.items.map(item => ({
        mediaId: item.mediaId, toExtensionId: item.toExtensionId, toExternalId: item.toExternalId,
      }));
    }
    if (!reviewDraftForJob && isSourceMigrationDraftFor(initialDraft, sourceId, manga.map(item => item.id))) {
      reviewDraftForJob = initialDraft;
    }
    resumeConflict = false;
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    serverRun = true;
    migrationTargetSourceIds = [...new Set(job.items.map(item => item.toExtensionId))];
    targetSources = allSources.filter(source => migrationTargetSourceIds.includes(source.id));
    const byId = new Map(job.items.map(it => [it.mediaId, it]));
    entries = entries.map(e => {
      const it = byId.get(e.manga.id);
      if (!it) return e;
      const status: EntryResult["status"] =
        it.state === "MIGRATED" ? "migrated" :
        it.state === "FAILED" ? "failed" :
        it.state === "SKIPPED" ? "skipped" :
        it.state === "MIGRATING" ? "migrating" :
        it.state === "PENDING" ? "pending" : e.status;
      return { ...e, status, error: it.error ?? undefined };
    });
    migrateProgress = {
      done: job.done,
      total: job.total,
      failed: job.failed,
      skipped: job.items.filter(item => item.state === "SKIPPED").length,
    };
    for (const it of job.items) {
      if (it.state === "MIGRATED" && it.newMediaId) void runCarryover(it);
    }
    persistOrClearMigrationResume(job);
    if (job.running) {
      phase = "migrating";
      pollTimer = setTimeout(async () => {
        if (destroyed) return;
        const next = await tsunagu.migrationJob().catch(() => job);
        if (!destroyed && next) follow(next);
      }, 1000);
      return;
    }
    phase = "done";
    const migrated = job.items.filter(item => item.state === "MIGRATED").length;
    const skipped = job.items.filter(item => item.state === "SKIPPED").length;
    if (notify) {
      addToast({
        kind: "success",
        title: t("extensions.migrate.toastComplete"),
        body: t("extensions.migrate.toastBody", { migrated, failed: job.failed, skipped }),
      });
    }
  }

  async function carryOver(it: MigrationItem): Promise<boolean> {
    if (!it.newMediaId) return false;
    carryOverPrefs(it.mediaId, it.newMediaId);

    const chapters = oldChapters.get(it.mediaId);
    if (!chapters) return !hasBookmarks(it.mediaId);

    const entry = await tsunagu.libraryEntry(it.newMediaId).catch(() => null);
    if (!entry) return false;
    let newChapters = await tsunagu.chapters(it.newMediaId).catch(() => []);
    if (hasBookmarks(it.mediaId) && newChapters.length === 0) {
      newChapters = await tsunagu.syncChapters(it.newMediaId).catch(() => []);
    }
    const result = carryOverBookmarks(it.mediaId, chapters, entry, newChapters);
    if (result.remaining > 0) {
      addToast({
        kind: "info",
        title: t("extensions.migrate.bookmarkPartialTitle"),
        body: t("extensions.migrate.bookmarkPartialBody", { moved: result.moved, remaining: result.remaining, title: entry.title }),
      });
      return false;
    }
    return true;
  }

  async function runCarryover(it: MigrationItem, retry = false): Promise<void> {
    if (!it.newMediaId || carryoverRunningIds.includes(it.mediaId)) return;
    const allowed = retry ? carryover.retry(it.mediaId) : carryover.begin(it.mediaId);
    if (!allowed) return;

    carryoverRunningIds = [...carryoverRunningIds, it.mediaId];
    try {
      const completed = await carryOver(it);
      if (completed) {
        carryover.complete(it.mediaId);
        carriedMediaIds = carryover.snapshot();
      } else {
        console.warn("Migration bookmark/preference carryover remains pending", it.mediaId);
      }
    } catch (error) {
      console.warn("Migration bookmark/preference carryover failed", error);
    } finally {
      carryoverRunningIds = carryoverRunningIds.filter(id => id !== it.mediaId);
      if (latestMigrationJob) persistOrClearMigrationResume(latestMigrationJob);
    }
  }

  function retryCarryover(mediaId: string): void {
    const item = latestMigrationJob?.items.find(candidate =>
      candidate.mediaId === mediaId && candidate.state === "MIGRATED" && !!candidate.newMediaId,
    );
    if (item) void runCarryover(item, true);
  }

  async function retryMigrationEntry(entry: EntryResult): Promise<void> {
    const mediaId = entry.manga.id;
    if (serverRun || phase !== "done" || retryingItemIds.includes(mediaId)) return;
    const failedItem = latestMigrationJob?.items.find(item =>
      item.mediaId === mediaId && (item.state === "FAILED" || item.state === "SKIPPED"),
    );
    const reviewedItem = activeReviewedItems.find(item => item.mediaId === mediaId);
    if (!failedItem || !reviewedItem) return;

    retryingItemIds = [...retryingItemIds, mediaId];
    try {
      const job = await tsunagu.startMigration([{ ...reviewedItem }]);
      if (!job) {
        throw new Error("The connected Tsunagu does not support retrying individual migration items.");
      }
      follow(job);
    } catch (error) {
      addToast({
        kind: "error",
        title: t("extensions.migrate.retryFailed"),
        body: error instanceof Error ? error.message : String(error),
      });
    } finally {
      retryingItemIds = retryingItemIds.filter(id => id !== mediaId);
    }
  }

  async function cancelMigration() {
    await tsunagu.cancelMigration().catch(() => {});
  }

  async function cancelEntry(entry: EntryResult) {
    const mediaId = entry.manga.id;
    if (cancellingItemIds.includes(mediaId)) return;
    cancellingItemIds = [...cancellingItemIds, mediaId];
    try {
      const job = await tsunagu.cancelMigrationItem(mediaId);
      if (job) follow(job);
    } catch (error) {
      addToast({
        kind: "error",
        title: t("extensions.migrate.cancelItemFailed"),
        body: error instanceof Error ? error.message : String(error),
      });
    } finally {
      cancellingItemIds = cancellingItemIds.filter(id => id !== mediaId);
    }
  }

  // Servers before 0.8.2 can only migrate one title per request, so the window drives the batch.
  async function migrateHere(toMigrate: EntryResult[]) {
    for (const entry of toMigrate) {
      const idx = entries.indexOf(entry);
      entries[idx] = { ...entries[idx], status: "migrating" };
      try {
        await migrateMedia(entry.manga.id, entry.selectedSource!.id, entry.match!.sourceEntryId!);
        entries[idx] = { ...entries[idx], status: "migrated" };
        migrateProgress = { ...migrateProgress, done: migrateProgress.done + 1 };
      } catch (e: any) {
        entries[idx] = { ...entries[idx], status: "failed", error: e.message };
        migrateProgress = { ...migrateProgress, done: migrateProgress.done + 1, failed: migrateProgress.failed + 1 };
      }
    }

    phase = "done";
    addToast({
      kind: "success",
      title: t("extensions.migrate.toastComplete"),
      body: t("extensions.migrate.toastBody", { migrated: migrateProgress.done - migrateProgress.failed, failed: migrateProgress.failed, skipped: migrateProgress.skipped }),
    });
  }

  // Reconnect to a live server job, or offer an explicit resume for an interrupted one.
  $effect(() => {
    if (loadingSources) return;
    void allSources.length;
    tsunagu.migrationJob().then(job => {
      if (!job || destroyed) return;
      const sameGroup = isSourceMigrationJobForGroup(job.items.map(item => item.mediaId), sourceId, manga);
      const savedResume = isSourceMigrationJobResumeFor(initialJobResume, sourceId, manga.map(item => item.id))
        ? initialJobResume
        : null;
      const matchesSavedReview = !!savedResume &&
        sourceMigrationJobMatchesResume(job.items.map(item => ({
          mediaId: item.mediaId, toExtensionId: item.toExtensionId, toExternalId: item.toExternalId,
        })), savedResume) &&
        ((savedResume.jobId === null && savedResume.previousJobId === null) ||
          savedResume.jobId === job.id || savedResume.previousJobId === job.id);

      if (savedResume && !matchesSavedReview) {
        resumeConflict = true;
        return;
      }
      if (!sameGroup && !matchesSavedReview) return;

      if (matchesSavedReview && savedResume) {
        activeReviewedItems = savedResume.reviewedItems.map(item => ({ ...item }));
        reviewDraftForJob = savedResume.reviewDraft;
        previousJobId = savedResume.jobId ?? savedResume.previousJobId ?? job.id;
        serverJobId = job.id;
        restoreReviewDraft(savedResume.reviewDraft, job);
        follow(job, false);

        const hasPendingItems = job.items.some(item =>
          item.state === "PENDING" || item.state === "MIGRATING",
        );
        if (!job.running && hasPendingItems) {
          interruptedJob = true;
          phase = "review";
          serverRun = false;
          migrateProgress = {
            done: job.done,
            total: job.total,
            failed: job.failed,
            skipped: job.items.filter(item => item.state === "SKIPPED").length,
          };
          searchProgress = { done: searchProgress.total, total: searchProgress.total };
          schedulePersistence();
        } else if (!job.running) {
          interruptedJob = false;
          phase = "done";
          publishPersistence();
        }
        return;
      }

      if (job.running) {
        const known = new Map(manga.map(item => [item.id, item]));
        entries = job.items.map(item => ({
          manga: known.get(item.mediaId) ?? { id: item.mediaId, title: item.title, thumbnailUrl: "", unreadCount: 0, downloadCount: 0, source: null },
          match: null, options: [], selectedSource: null, excluded: false,
          chapters: [], similarity: 0, status: "pending", manualSelection: false,
        }));
        phase = "migrating";
        follow(job);
      }
    }).catch(() => {});
  });
</script>

<div class="overlay" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) close(); }} onkeydown={(e) => { if (e.key === "Escape") close(); }}>
  <div class="modal">

    <div class="modal-header">
      <div class="source-context">
        <div class="source-icon-wrap">
          <ExtensionIcon src={originalSourceIconUrl} alt={originalSourceName} class="src-icon" size={36} />
        </div>
        <div class="source-context-info">
          <span class="modal-eyebrow">{t("extensions.migrate.eyebrow")}</span>
          <span class="modal-title">{originalSourceName}</span>
          <span class="modal-sub">{t("extensions.migrate.titlesInLibrary", { count: manga.length })}</span>
        </div>
      </div>
      <button
        class="close-btn"
        onclick={close}
        disabled={!canCloseSourceMigration(phase, serverRun)}
        title={!canCloseSourceMigration(phase, serverRun) ? t("extensions.migrate.migrating") : undefined}
      ><X size={14} weight="light" /></button>
    </div>

    <div class="body">

      {#if phase === "pick-target"}
        <div class="phase-label-row">
          <span class="phase-label">{t("extensions.migrate.selectDestinations")}</span>
          <button class="select-visible-btn" type="button" onclick={toggleVisibleSources} disabled={visibleSources.length === 0}>{t("extensions.migrate.toggleVisibleSources")}</button>
        </div>
        {#if loadingSources}
          <div class="centered"><CircleNotch size={16} weight="light" class="anim-spin" style="color:var(--text-faint)" /></div>
        {:else if allSources.length === 0}
          <div class="centered"><span class="hint">{t("extensions.migrate.noOtherSources")}</span></div>
        {:else}
          {#if hasMultipleLangs}
            <div class="src-lang-bar">
              {#if langStripOverflow}
                <button class="src-lang-nav" onclick={() => scrollLangStrip(-1)}>‹</button>
              {/if}
              <div class="src-lang-chips" bind:this={langStripEl}>
                <button class="src-lang-chip" class:src-lang-chip-active={selectedLang === LANG_ALL} onclick={() => selectedLang = LANG_ALL}>{t("common.all")}</button>
                {#each availableLangs as lang}
                  <button class="src-lang-chip" class:src-lang-chip-active={selectedLang === lang} onclick={() => selectedLang = lang}>
                    {langBadge(lang)}
                  </button>
                {/each}
              </div>
              {#if langStripOverflow}
                <button class="src-lang-nav" onclick={() => scrollLangStrip(1)}>›</button>
              {/if}
            </div>
          {/if}
          <div class="source-list">
            {#each visibleSources as src (src.id)}
              <button
                class="source-row"
                class:source-row-selected={selectedTargetIds.includes(src.id)}
                type="button"
                aria-pressed={selectedTargetIds.includes(src.id)}
                onclick={() => toggleTargetSource(src.id)}
              >
                <div class="source-icon-wrap">
                  <ExtensionIcon src={src.iconUrl} alt={src.name} class="source-icon" size={36} />
                </div>
                <div class="source-info">
                  <span class="source-name">{src.displayName}</span>
                  <span class="source-meta">{src.isNsfw ? t("extensions.migrate.sourceMetaNsfw", { lang: langBadge(src.lang) }) : langBadge(src.lang)}</span>
                </div>
                {#if selectedTargetIds.includes(src.id)}
                  <Check size={15} weight="bold" class="source-selected-icon" />
                {:else}
                  <span class="source-unselected-icon"></span>
                {/if}
              </button>
            {/each}
          </div>
          <div class="source-picker-actions">
            <span>{t("extensions.migrate.selectedSources", { count: selectedSources.length })}</span>
            <button class="migrate-btn" type="button" onclick={() => openGlobalSearch(selectedSources)} disabled={selectedSources.length === 0 || blockedByOtherSnapshot}>
              <MagnifyingGlass size={13} weight="bold" /> {t("extensions.migrate.searchGlobally")}
            </button>
          </div>
        {/if}

      {:else if phase === "review" || phase === "migrating" || phase === "done"}
        <div class="review-header">
          <div class="review-route">
            <div class="review-source">
              <div class="source-icon-wrap small">
                <ExtensionIcon src={originalSourceIconUrl} alt={originalSourceName} class="source-icon" size={20} />
              </div>
              <span class="review-source-name">{originalSourceName}</span>
            </div>
            <ArrowRight size={14} weight="light" style="color:var(--text-faint);flex-shrink:0" />
            {#if targetSources.length > 0}
              <div class="review-source">
                <div class="source-icon-wrap small">
                  <ExtensionIcon src={targetSources[0].iconUrl} alt={targetSources[0].name} class="source-icon" size={20} />
                </div>
                <span class="review-source-name">{targetSources.length === 1 ? targetSources[0].displayName : t("extensions.migrate.searchAcrossSources", { count: targetSources.length })}</span>
              </div>
            {/if}
          </div>

          {#if phase === "review"}
            <div class="review-progress-row">
              <div class="review-progress-bar">
                <div class="review-progress-fill" style="transform:scaleX({(searchProgress.total ? (searchProgress.done / searchProgress.total) * 100 : 0) / 100})"></div>
              </div>
              <span class="review-progress-label">
                {#if interruptedJob}
                  {t("extensions.migrate.interruptedSummary", { done: migrateProgress.done, total: migrateProgress.total })}
                {:else if searchProgress.done < searchProgress.total}
                  {t("extensions.migrate.searchingProgress", { current: searchProgress.done + 1, total: searchProgress.total })}
                {:else}
                  {t("extensions.migrate.reviewSummary", { found: foundCount, noMatch: noMatchCount })}
                {/if}
              </span>
            </div>
          {:else if phase === "migrating"}
            <div class="review-progress-row">
              <div class="review-progress-bar">
                <div class="review-progress-fill" style="transform:scaleX({(migrateProgress.total ? (migrateProgress.done / migrateProgress.total) * 100 : 0) / 100})"></div>
              </div>
              <span class="review-progress-label">{t("extensions.migrate.migratingProgress", { done: migrateProgress.done, total: migrateProgress.total })}</span>
              {#if serverRun}<button class="back-btn" onclick={cancelMigration}>{t("common.cancel")}</button>{/if}
            </div>
            {#if serverRun}<span class="hint">{t("extensions.migrate.keepsRunning")}</span>{/if}
          {:else}
            <div class="done-summary">
              <Check size={13} weight="bold" style="color:var(--color-success)" />
              <span class="done-label">{failedCount > 0 ? t("extensions.migrate.doneSummaryFailed", { migrated: migratedCount, failed: failedCount, skipped: skippedCount }) : t("extensions.migrate.doneSummary", { migrated: migratedCount, skipped: skippedCount })}</span>
            </div>
          {/if}
        </div>

        <div class="entry-list">
          {#each entries as entry, idx}
            <div class="entry-row" class:entry-migrated={entry.status === "migrated"} class:entry-failed={entry.status === "failed"}>
              <div class="entry-cover-wrap">
                <Thumbnail src={resolvedCover(entry.manga.id, entry.manga.thumbnailUrl)} alt={entry.manga.title} class="entry-cover" />
              </div>

              <div class="entry-info">
                <span class="entry-title">{entry.manga.title}</span>
                {#if entry.status === "found" && entry.match}
                  <span class="entry-match">
                    <Sparkle size={9} weight="fill" style="color:var(--accent-fg);flex-shrink:0" />
                    {entry.match.title}
                    <span class="entry-sim">{Math.round(entry.similarity * 100)}%</span>
                    <small>{entry.selectedSource?.displayName}</small>
                  </span>
                {:else if entry.status === "no-match"}
                  <span class="entry-no-match">{entry.options.length ? t("extensions.migrate.noAutomaticMatch") : t("extensions.migrate.noMatch")}</span>
                {:else if entry.status === "searching"}
                  <span class="entry-searching">{t("extensions.migrate.searching")}</span>
                {:else if entry.status === "pending"}
                  <span class="entry-searching">{t("extensions.migrate.pending")}</span>
                {:else if entry.status === "migrating"}
                  <span class="entry-searching">{t("extensions.migrate.migrating")}</span>
                {:else if entry.status === "skipped"}
                  <span class="entry-skipped">{t("extensions.migrate.skipped")}</span>
                {:else if entry.status === "migrated"}
                  <span class="entry-done">{t("extensions.migrate.migrated")}</span>
                {:else if entry.status === "failed"}
                  <span class="entry-fail">{entry.error ?? t("extensions.migrate.failed")}</span>
                {/if}
                {#if phase === "done" && (entry.status === "failed" || entry.status === "skipped")}
                  <button
                    class="entry-pick-btn"
                    type="button"
                    onclick={() => retryMigrationEntry(entry)}
                    disabled={retryingItemIds.includes(entry.manga.id)}
                  >
                    {retryingItemIds.includes(entry.manga.id) ? t("common.loading") : t("extensions.migrate.retryThisTitle")}
                  </button>
                {:else if phase === "done" && entry.status === "migrated" &&
                  latestMigrationJob?.items.some(item => item.mediaId === entry.manga.id && item.state === "MIGRATED" && !!item.newMediaId) &&
                  !carriedMediaIds.includes(entry.manga.id)}
                  <button
                    class="entry-pick-btn"
                    type="button"
                    onclick={() => retryCarryover(entry.manga.id)}
                    disabled={carryoverRunningIds.includes(entry.manga.id)}
                  >
                    {carryoverRunningIds.includes(entry.manga.id) ? t("common.loading") : t("extensions.migrate.retryBookmarks")}
                  </button>
                {/if}
                {#if phase === "review" && entry.options.length > 0 && !entry.excluded}
                  <button class="entry-pick-btn" type="button" onclick={() => matchPickerIndex = matchPickerIndex === idx ? null : idx}>
                    {entry.match ? t("extensions.migrate.changeMatch") : t("extensions.migrate.chooseMatch")} · {entry.options.length}
                  </button>
                {/if}
                {#if phase === "review" && matchPickerIndex === idx}
                  <div class="entry-match-picker">
                    {#each entry.options as option (option.source.id + ":" + (option.manga.sourceEntryId ?? option.manga.id))}
                      <button
                        class="entry-match-option"
                        class:entry-match-option-selected={entry.match?.sourceEntryId === option.manga.sourceEntryId && entry.selectedSource?.id === option.source.id}
                        type="button"
                        onclick={() => setEntryMatch(idx, option)}
                      >
                        <span>{option.manga.title}</span>
                        <small>{option.source.displayName} · {Math.round(option.similarity * 100)}%</small>
                      </button>
                    {/each}
                  </div>
                {/if}
              </div>

              <div class="entry-status">
                {#if entry.status === "searching" || entry.status === "migrating"}
                  <CircleNotch size={13} weight="light" class="anim-spin" style="color:var(--text-faint)" />
                {:else if entry.status === "found"}
                  <div class="entry-cover-match">
                    <Thumbnail src={resolvedCover(entry.match!.id, entry.match!.thumbnailUrl)} alt={entry.match!.title} class="entry-match-cover" />
                  </div>
                  {#if phase === "review"}
                    <button class="entry-exclude-btn" onclick={() => excludeEntry(idx)} title={t("extensions.migrate.exclude")}>
                      <X size={10} weight="bold" />
                    </button>
                  {/if}
                {:else if entry.status === "migrated"}
                  <Check size={13} weight="bold" style="color:var(--color-success)" />
                {:else if entry.status === "failed"}
                  <Warning size={13} weight="light" style="color:var(--color-error)" />
                {/if}
                {#if phase === "migrating" && serverRun && (entry.status === "pending" || entry.status === "migrating")}
                  <button
                    class="entry-cancel-btn"
                    type="button"
                    onclick={() => cancelEntry(entry)}
                    disabled={cancellingItemIds.includes(entry.manga.id)}
                    title={t("extensions.migrate.cancelThisTitle")}
                  >
                    {#if cancellingItemIds.includes(entry.manga.id)}
                      <CircleNotch size={11} class="anim-spin" />
                    {:else}
                      <X size={11} />
                    {/if}
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>

        {#if phase === "review" && searchProgress.done === searchProgress.total}
          <div class="review-actions">
            <button class="back-btn" onclick={changeTargetSources}>{t("extensions.migrate.changeSource")}</button>
            {#if entries.some(entry => entry.status === "no-match" && !entry.excluded) && !interruptedJob && !reviewDraftForJob}
              <button class="back-btn" onclick={searchMissingGlobally}>{t("extensions.migrate.searchMissingGlobally")}</button>
            {/if}
            <button class="migrate-btn" onclick={startMigration} disabled={blockedByOtherSnapshot || resumeConflict || (interruptedJob ? activeReviewedItems.length === 0 : foundCount === 0)}>
              <Swap size={13} weight="bold" />
              {interruptedJob
                ? t("extensions.migrate.resumeInterrupted", { count: activeReviewedItems.length })
                : t("extensions.migrate.migrateTitles", { count: foundCount })}
            </button>
          </div>
          {#if interruptedJob}
            <p class="hint resume-hint">{t("extensions.migrate.interruptedHint")}</p>
          {:else if blockedByOtherSnapshot}
            <p class="hint resume-hint">{t("extensions.migrate.otherSnapshotBody")}</p>
          {:else if resumeConflict}
            <p class="hint resume-hint">{t("extensions.migrate.resumeConflictBody")}</p>
          {/if}
        {/if}

        {#if phase === "done"}
          <div class="review-actions">
            <button class="migrate-btn" onclick={() => { if (latestMigrationJob) persistOrClearMigrationResume(latestMigrationJob); else publishPersistence(); onDone(); }}><Check size={13} weight="bold" /> {t("common.done")}</button>
          </div>
        {/if}
      {/if}

    </div>
  </div>
</div>

<style>
  .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: var(--z-modal); animation: fadeIn 0.1s ease both; }
  .modal { background: var(--bg-base); border: 1px solid var(--border-base); border-radius: var(--radius-xl); width: 560px; max-width: calc(100% - var(--sp-6)); max-height: calc(100% - var(--sp-8)); display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 8px 40px rgba(0,0,0,0.5); }

  .modal-header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-4) var(--sp-5); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; }
  .source-context { display: flex; align-items: center; gap: var(--sp-3); min-width: 0; }
  .source-icon-wrap { width: 36px; height: 36px; border-radius: var(--radius-md); overflow: hidden; flex-shrink: 0; background: var(--bg-raised); border: 1px solid var(--border-dim); }
  .source-icon-wrap.small { width: 20px; height: 20px; border-radius: var(--radius-sm); }
  :where(.source-icon-wrap) :global(.src-icon) { width: 100%; height: 100%; object-fit: cover; }
  :where(.source-icon-wrap) :global(.source-icon) { width: 100%; height: 100%; object-fit: cover; }
  .source-context-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .modal-eyebrow { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .modal-title { font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-primary); letter-spacing: var(--tracking-tight); }
  .modal-sub { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .close-btn { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: var(--radius-md); color: var(--text-faint); background: none; border: none; cursor: pointer; transition: color var(--t-base), background var(--t-base); flex-shrink: 0; margin-top: 2px; }
  .close-btn:hover:not(:disabled) { color: var(--text-muted); background: var(--bg-raised); }
  .close-btn:disabled { opacity: 0.35; cursor: not-allowed; }

  .body { flex: 1; overflow: hidden; display: flex; flex-direction: column; min-height: 0; }

  .phase-label-row { padding: var(--sp-3) var(--sp-4) var(--sp-2); flex-shrink: 0; }
  .phase-label { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-widest); text-transform: uppercase; }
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
  .source-row-selected { background: var(--accent-muted); border-color: var(--accent-dim); }
  .source-selected-icon { flex-shrink: 0; color: var(--accent-fg); }
  .source-unselected-icon { width: 15px; height: 15px; flex-shrink: 0; border: 1px solid var(--border-strong); border-radius: 4px; }
  .select-visible-btn { margin-left: auto; border: 0; background: none; color: var(--accent-fg); font-size: var(--text-2xs); cursor: pointer; }
  .source-picker-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-3) var(--sp-4); border-top: 1px solid var(--border-dim); flex-shrink: 0; }
  .source-picker-actions > span { color: var(--text-faint); font-size: var(--text-xs); }
  .source-info { flex: 1; display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
  .source-name { font-size: var(--text-sm); font-weight: var(--weight-medium); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .source-meta { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  :where(.source-row) :global(.source-arrow) { color: var(--text-faint); opacity: 0; transition: opacity var(--t-base); flex-shrink: 0; }
  .source-row:hover :global(.source-arrow) { opacity: 1; }

  .review-header { padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--border-dim); flex-shrink: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
  .review-route { display: flex; align-items: center; gap: var(--sp-2); }
  .review-source { display: flex; align-items: center; gap: var(--sp-2); min-width: 0; }
  .review-source-name { font-size: var(--text-xs); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: var(--weight-medium); }
  .review-progress-row { display: flex; align-items: center; gap: var(--sp-3); }
  .review-progress-bar { flex: 1; height: 3px; background: var(--bg-overlay); border-radius: var(--radius-full); overflow: hidden; }
  .review-progress-fill { height: 100%; background: var(--accent); border-radius: var(--radius-full); transform-origin: left center; transition: transform 0.3s ease; }
  .review-progress-label { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); white-space: nowrap; flex-shrink: 0; }
  .done-summary { display: flex; align-items: center; gap: var(--sp-2); }
  .done-label { font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-secondary); letter-spacing: var(--tracking-wide); }

  .entry-list { flex: 1; overflow-y: auto; padding: var(--sp-2); display: flex; flex-direction: column; gap: 1px; }
  .entry-row { display: flex; align-items: center; gap: var(--sp-3); padding: 7px var(--sp-3); border-radius: var(--radius-md); border: 1px solid transparent; transition: background var(--t-fast); }
  .entry-row:hover { background: var(--bg-raised); }
  .entry-migrated { opacity: 0.5; }
  .entry-failed { border-color: rgba(180,60,60,0.15); background: rgba(180,60,60,0.04); }
  .entry-cover-wrap { width: 28px; height: 42px; border-radius: var(--radius-sm); overflow: hidden; background: var(--bg-raised); border: 1px solid var(--border-dim); flex-shrink: 0; }
  :where(.entry-cover-wrap) :global(.entry-cover) { width: 100%; height: 100%; object-fit: cover; }
  .entry-info { flex: 1; display: flex; flex-direction: column; gap: 3px; min-width: 0; overflow: hidden; }
  .entry-title { font-size: var(--text-sm); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .entry-match { display: flex; align-items: center; gap: 4px; font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .entry-sim { background: var(--bg-overlay); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); padding: 0 4px; font-size: 9px; flex-shrink: 0; }
  .entry-match small { color: var(--text-faint); font-size: 9px; }
  .entry-pick-btn { align-self: flex-start; padding: 2px 0; border: 0; background: none; color: var(--accent-fg); font-family: var(--font-ui); font-size: 10px; cursor: pointer; }
  .entry-match-picker { display: flex; flex-direction: column; gap: 2px; max-height: 132px; overflow: auto; padding: 4px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-surface); }
  .entry-match-option { display: flex; justify-content: space-between; align-items: center; gap: var(--sp-2); min-width: 0; padding: 5px 7px; border: 1px solid transparent; border-radius: var(--radius-sm); background: none; color: var(--text-secondary); text-align: left; cursor: pointer; }
  .entry-match-option:hover, .entry-match-option-selected { background: var(--accent-muted); border-color: var(--accent-dim); }
  .entry-match-option span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--text-xs); }
  .entry-match-option small { flex-shrink: 0; color: var(--text-faint); font-size: 9px; }
  .entry-no-match { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .entry-searching { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .entry-done { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--color-success); letter-spacing: var(--tracking-wide); }
  .entry-fail { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--color-error); letter-spacing: var(--tracking-wide); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .entry-skipped { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .entry-status { display: flex; align-items: center; gap: var(--sp-1); flex-shrink: 0; }
  .entry-cover-match { width: 24px; height: 36px; border-radius: var(--radius-sm); overflow: hidden; background: var(--bg-raised); border: 1px solid var(--border-dim); flex-shrink: 0; }
  :where(.entry-cover-match) :global(.entry-match-cover) { width: 100%; height: 100%; object-fit: cover; }
  .entry-exclude-btn { display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: var(--radius-sm); color: var(--text-faint); background: none; border: none; cursor: pointer; transition: color var(--t-base), background var(--t-base); flex-shrink: 0; }
  .entry-exclude-btn:hover { color: var(--color-error); background: var(--bg-raised); }
  .entry-cancel-btn { display: inline-flex; align-items: center; justify-content: center; width: 23px; height: 23px; flex-shrink: 0; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: none; color: var(--text-faint); cursor: pointer; }
  .entry-cancel-btn:hover:not(:disabled) { color: var(--color-error); border-color: var(--color-error); background: rgba(180,60,60,.06); }
  .entry-cancel-btn:disabled { opacity: .45; cursor: default; }

  .review-actions { display: flex; justify-content: flex-end; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); border-top: 1px solid var(--border-dim); flex-shrink: 0; }
  .resume-hint { padding: 0 var(--sp-4) var(--sp-3); margin: 0; }
  .back-btn { font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 6px 10px; border-radius: var(--radius-md); background: none; color: var(--text-muted); border: 1px solid var(--border-dim); cursor: pointer; transition: color var(--t-base), border-color var(--t-base), background var(--t-base); }
  .back-btn:hover { color: var(--text-secondary); border-color: var(--border-strong); background: var(--bg-raised); }
  .migrate-btn { display: flex; align-items: center; gap: var(--sp-2); font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 7px 16px; border-radius: var(--radius-md); background: var(--accent-dim); border: 1px solid var(--accent); color: var(--accent-fg); cursor: pointer; transition: background var(--t-base), border-color var(--t-base); }
  .migrate-btn:hover:not(:disabled) { background: var(--accent-muted); border-color: var(--accent-bright); }
  .migrate-btn:disabled { opacity: 0.4; cursor: default; }

  @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
</style>
