<script lang="ts">
  import { untrack }      from 'svelte'
  import { t } from '#lib/i18n/index.svelte.ts'
  import { goto }         from '$app/navigation'
  import SeriesHeader     from '#lib/components/series/SeriesHeader.svelte'
  import CoverAmbience    from '#lib/components/shared/manga/CoverAmbience.svelte'
  import { resolvedCover } from '#lib/core/cover/coverResolver.ts'
  import SeriesActions    from '#lib/components/series/SeriesActions.svelte'
  import ChapterList      from '#lib/components/series/ChapterList.svelte'
  import {
    CheckCircle, Circle, ArrowFatLinesUp, ArrowFatLinesDown,
    ArrowFatLineUp, ArrowFatLineDown, Download, Trash, DownloadSimple, CheckSquare,
  } from 'phosphor-svelte'

  type MenuSeparator = { separator: true }
  type MenuItem     = { label: string; icon?: any; onClick: () => void; danger?: boolean; disabled?: boolean; separator?: never; children?: MenuEntry[] }
  type MenuEntry    = MenuItem | MenuSeparator
  import { tsunagu } from '#lib/server-adapters/tsunagu/index.ts'
  import { downloadStore }             from '#lib/state/downloads.svelte.ts'
  import { saveScroll, getScroll }     from '#lib/state/app.svelte.ts'
  import { seriesState, seriesHref, loadSeriesMetadata, resolveMediaId } from '#lib/state/series.svelte.ts'
  import { installedExtensionsState, loadInstalledExtensions } from '#lib/state/installedExtensions.svelte.ts'
  import { buildChapterSourceRequests, type ChapterSourceRequest } from '#lib/core/chapterSourceSelection.ts'
  import { canonicalLang } from '#lib/core/lang.ts'
  import { selectMediaSourceVariant } from '#lib/core/sourceVariantSelection.ts'
  import { readerState } from '#lib/state/mangaReader.svelte.ts'
  import { settingsState, updateSettings } from '#lib/state/settings.svelte.ts'
  import { libraryState, loadLibrary, isInLibrary, foldersOf, setInLibrary, setInFolder, createFolder, adoptLegacyKeys } from '#lib/state/library.svelte.ts'
  import { markChaptersRead }          from '#lib/state/reading.ts'
  import { linksOf }                   from '#lib/state/links.ts'
  import { cache, CACHE_KEYS }         from '#lib/core/cache/queryCache.ts'
  import type { MangaPrefs, ChapterSortMode, ChapterSortDir, ChapterReadFilter, ChapterDownloadFilter, ChapterBookmarkFilter } from '#lib/types/settings.ts'
  import { filterChaptersByStatus, hasActiveChapterStatusFilters } from '#lib/core/chapterFilters.ts'
  import { addToast }                  from '#lib/state/notifications.svelte.ts'
  import { hasOverrides, loadMediaAutomation } from '#lib/state/automation.svelte.ts'
  import { errorMessage }              from '#lib/core/runBulk.ts'
  import { openMangaFolder }           from '#lib/core/filesystem.ts'
  import { pickResume, readProgress }  from '#lib/core/chapterList.ts'
  import { analyzeChapterInventory } from '#lib/core/chapterInventory.ts'
  import { trackerSyncNeedsChapterRefresh } from '#lib/core/chapterProgress.ts'

  import type { Manga, Chapter } from '#lib/types/index.ts'
  import type { Folder, TrackLink } from '#lib/server-adapters/types.ts'
  import AutomationPanel  from '#lib/components/series/panels/AutomationPanel.svelte'
  import CoverPickerPanel from '#lib/components/series/panels/CoverPickerPanel.svelte'
  import TrackerPanel     from '#lib/components/series/panels/TrackerPanel.svelte'
  import MetadataMatchPanel from '#lib/components/series/panels/MetadataMatchPanel.svelte'
  import MigrateModal     from '#lib/components/shared/manga/MigrateModal.svelte'
  import { clearKeywordSearchSnapshot, migrationSearchScope } from '#lib/components/browse/lib/keywordSearchSession.ts'
  import LibraryFolderPicker from '#lib/components/shared/manga/LibraryFolderPicker.svelte'
  import SeriesLinkPanel  from '#lib/components/shared/manga/SeriesLinkPanel.svelte'
  import SourcesPanel     from '#lib/components/series/panels/SourcesPanel.svelte'

  interface Props { extensionId: string; sourceEntryId: string; mid?: string }
  let { extensionId, sourceEntryId, mid }: Props = $props()

  const hasSource = $derived(extensionId !== '_' && sourceEntryId !== '_')
  const isMigrationCandidate = $derived(
    !!seriesState.migrationSession?.target &&
    seriesState.migrationSession.stage === 'candidate' &&
    seriesState.migrationSession.target.extensionId === extensionId &&
    seriesState.migrationSession.target.sourceEntryId === sourceEntryId
  )
  const shouldResumeMigration = $derived(
    !!seriesState.migrationSession &&
    seriesState.migrationSession.sourceExtensionId === extensionId &&
    seriesState.migrationSession.sourceEntryId === sourceEntryId
  )

  let mediaId = $state<string | null>(null)
  let manga   = $state<Manga | null>(null)
  let selectedSourceLabel: string | null = $state(null)

  // Detached/removed extension titles are still remote content and must remain migratable.
  const isLocal      = $derived(manga != null && !manga.extensionId && !manga.extensionRemovedAt)
  const inLibrary    = $derived(manga ? isInLibrary(manga) : false)
  const mangaFolders = $derived(mediaId ? foldersOf(mediaId) : [])

  let loadingManga:    boolean      = $state(false)
  let enqueueing:      Set<string>  = $state(new Set())
  let togglingLibrary: boolean      = $state(false)
  let libraryFolderPickerOpen = $state(false)
  const viewMode = $derived(settingsState.settings.chapterViewMode ?? 'list')
  const titleAmbienceEnabled = $derived(settingsState.settings.homeHighlights.ambienceMode === 'all-title-pages')
  const titleAmbienceCover = $derived(manga ? resolvedCover(manga.id, manga.thumbnailUrl) : null)
  let deletingAll:     boolean      = $state(false)
  let refreshing:      boolean      = $state(false)
  let selectedIds:     Set<string>  = $state(new Set())
  let migrateOpen:     boolean      = $state(false)
  let sourcesOpen:     boolean      = $state(false)
  let addSourceOpen:   boolean      = $state(false)
  let autoOpen:        boolean      = $state(false)
  let linkPickerOpen:  boolean      = $state(false)
  let coverPickerOpen: boolean      = $state(false)
  let trackLinks:      TrackLink[]  = $state([])
  let trackerOpen:     boolean      = $state(false)
  let metadataOpen:    boolean      = $state(false)
  let chapterListEl:   HTMLDivElement | null = $state(null)
  let chapterListRef:  ChapterList | undefined = $state(undefined)

  $effect(() => {
    const session = seriesState.migrationSession
    if (!session || !shouldResumeMigration || isMigrationCandidate || manga?.id !== session.sourceMediaId) return
    if (session.mode === 'add') addSourceOpen = true
    else if (session.stage === 'confirm' && session.target) migrateOpen = true
  })

  function clearMigrationSession() {
    const session = seriesState.migrationSession
    if (session && session.sourceMediaId === manga?.id) {
      clearKeywordSearchSnapshot(migrationSearchScope(session))
      seriesState.migrationSession = null
    }
  }

  function beginMigrationSearch() {
    if (!manga) return
    const session = {
      sourceMediaId: manga.id,
      sourceExtensionId: extensionId,
      sourceEntryId,
      mode: 'switch' as const,
      query: manga.title,
      contentType: manga.contentType ?? 'MANGA',
      sourceChapterCount: seriesState.chaptersFor(manga.id).length,
      stage: 'search' as const,
      results: [],
      searchErrors: [],
      selectedExtensionId: null,
      selectedLang: 'all',
      resultsScrollTop: 0,
      target: null,
    }
    clearKeywordSearchSnapshot(migrationSearchScope(session))
    seriesState.migrationSession = session
    void goto(`/browse?tab=keyword&q=${encodeURIComponent(manga.title)}`, { reset: false })
  }

  function useMigrationCandidate() {
    const session = seriesState.migrationSession
    if (!session?.target || session.mode !== 'switch') return
    seriesState.migrationSession = { ...session, stage: 'confirm' }
    void goto(seriesHref({
      id: session.sourceMediaId,
      extensionId: session.sourceExtensionId,
      sourceEntryId: session.sourceEntryId,
    }), { replaceState: true, reset: false })
  }

  function returnToMigrationSearch() {
    const session = seriesState.migrationSession
    if (!session || session.mode !== 'switch') return
    seriesState.migrationSession = { ...session, stage: 'search', target: null }
    migrateOpen = false
    history.back()
  }

  let openAbort:   AbortController | null = null
  let prevMediaId: string | null = null

  const get = <K extends keyof MangaPrefs>(key: K) => mediaId ? seriesState.getPref(mediaId, key) : undefined
  const set = <K extends keyof MangaPrefs>(key: K, value: MangaPrefs[K]) => { if (mediaId) seriesState.setPref(mediaId, key, value) }

  const chapters        = $derived(mediaId ? seriesState.chaptersFor(mediaId) : [])
  const loadingChapters = $derived(mediaId ? seriesState.isLoadingChapters(mediaId) : false)
  const chapterError    = $derived(mediaId ? seriesState.chapterError(mediaId) : null)

  const sortedChapters  = $derived(seriesState.activeChapterList)
  const chapterSortMode = $derived((get('chapterSortMode') ?? settingsState.settings.chapterSortMode) as ChapterSortMode)
  const chapterSortDir = $derived((get('chapterSortDir') ?? settingsState.settings.chapterSortDir) as ChapterSortDir)
  const chapterReadFilter = $derived((get('chapterReadFilter') ?? 'all') as ChapterReadFilter)
  const chapterDownloadFilter = $derived((get('chapterDownloadFilter') ?? 'all') as ChapterDownloadFilter)
  const chapterBookmarkFilter = $derived((get('chapterBookmarkFilter') ?? 'all') as ChapterBookmarkFilter)
  const statusFilters = $derived({ read: chapterReadFilter, downloaded: chapterDownloadFilter, bookmarked: chapterBookmarkFilter })
  const hasActiveStatusFilters = $derived(hasActiveChapterStatusFilters(statusFilters))
  const visibleChapters = $derived(filterChaptersByStatus(sortedChapters, statusFilters))

  const chapterGapSummary = $derived.by(() => {
    if (!mediaId || loadingManga || loadingChapters) return { state: 'loading' } as const
    const inventory = seriesState.chaptersFor(mediaId)
    if (inventory.length === 0) return { state: 'unavailable' } as const
    const analysis = analyzeChapterInventory(inventory.map((chapter) => ({
      number: chapter.sourceChapterNumber ?? null,
      scanlator: chapter.scanlator,
    })))
    if (analysis.missingChapterCount === null) return { state: 'inconclusive' } as const
    return { state: 'ready', missingChapterCount: analysis.missingChapterCount, ranges: analysis.ranges } as const
  })
  const hasSelection    = $derived(selectedIds.size > 0)

  const availableScanlators = $derived(
    [...new Set(chapters.map(c => c.scanlator).filter((s): s is string => !!s?.trim()))]
      .sort((a, b) => a.localeCompare(b))
  )

  const scanlatorFilter    = $derived((get('scanlatorFilter')    ?? []) as string[])
  const scanlatorBlacklist = $derived((get('scanlatorBlacklist') ?? []) as string[])
  const scanlatorForce     = $derived((get('scanlatorForce')     ?? false) as boolean)

  const progress        = $derived(readProgress(sortedChapters))
  const readCount       = $derived(progress.read)
  const totalCount      = $derived(sortedChapters.length)
  const progressPct     = $derived(progress.total > 0 ? (progress.read / progress.total) * 100 : 0)
  const downloadedCount = $derived(chapters.filter(c => c.downloaded).length)

  const continueChapter = $derived(mediaId ? pickResume(seriesState.readerChapterList, seriesState.resumeFor(mediaId)) : null)

  const hasAnyAutomation = $derived((!!mediaId && hasOverrides(mediaId)) || !!get('preferredScanlator'))

  $effect(() => { if (mediaId) { const id = mediaId; untrack(() => loadMediaAutomation(id)) } })

  const linkedIds = $derived(mediaId ? linksOf(mediaId) : [])

  function clearSelection() { selectedIds = new Set() }

  function toggleSelect(id: string, e: MouseEvent | KeyboardEvent) {
    e.stopPropagation()
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id); else next.add(id)
    selectedIds = next
  }

  // The route names the source entry; the server's media id is in ?mid= when the link came from Moku.
  async function routeMediaId(): Promise<string | null> {
    if (mid) return mid
    const lib = libraryState.items.find(m => m.sourceEntryId === sourceEntryId && m.extensionId === extensionId)
    if (lib) return lib.id
    return hasSource ? resolveMediaId(`${extensionId}:${sourceEntryId}`) : null
  }

  async function open(force = false): Promise<Manga | null> {
    openAbort?.abort()
    const ctrl = new AbortController()
    openAbort = ctrl
    loadingManga = !manga
    selectedSourceLabel = null
    try {
      const id = await routeMediaId()
      if (ctrl.signal.aborted) return null
      if (!id) throw new Error(t('series.detail.unknownError'))
      if (hasSource) adoptLegacyKeys([[`${extensionId}:${sourceEntryId}`, id]])
      mediaId = id
      // Reuse the Library row immediately while the authoritative metadata request
      // refreshes it. The row already owns the cached cover URL that the user just saw.
      const librarySnapshot = libraryState.items.find(item => item.id === id)
      if (librarySnapshot) {
        manga = librarySnapshot
        seriesState.activeManga = librarySnapshot
        trackLinks = librarySnapshot.trackLinks ?? []
        loadingManga = false
      }
      // An empty library can be fully loaded. Only defer source sync while the load is in progress.
      const inLibrary = libraryState.loading ? undefined : isInLibrary({ id, inLibrary: false })
      // Render the title as soon as its stored metadata is ready. Remote chapter
      // synchronization continues independently and updates the list when it finishes.
      const m = await loadSeriesMetadata({ id, inLibrary, extensionId: hasSource ? extensionId : undefined, sourceEntryId }, force)
      if (ctrl.signal.aborted) return null
      manga = m
      seriesState.activeManga = m
      trackLinks = m.trackLinks ?? []

      let selectedSourceRequests: ChapterSourceRequest[] | undefined
      if (hasSource) {
        let installed = installedExtensionsState.items
        if (!installedExtensionsState.loaded) {
          try { installed = await loadInstalledExtensions() } catch { /* Source metadata is a fallback when the extension catalog is unavailable. */ }
          if (ctrl.signal.aborted) return null
        }
        const [baseExtensionId] = extensionId.split("@", 2)
        const routeExtension = installed.find((extension) => extension.id === extensionId)
        const routeLanguage = routeExtension?.lang ?? "unknown"
        // Library URLs can retain the base ID; use the active attached source
        // there, but keep the installed language for direct source/preview routes.
        const selectedSource = selectMediaSourceVariant(
          m.sources,
          extensionId,
          sourceEntryId,
          routeLanguage,
          !!mid,
        )
        const selectedLanguage = selectedSource?.extensionLang ?? routeLanguage
        const selectedSourceVariantId = selectedSource?.sourceId
        const selectedInstalledExtension = selectedSource
          ? installed.find((extension) =>
              extension.id === `${baseExtensionId}@${selectedSourceVariantId}`
              && canonicalLang(extension.lang) === canonicalLang(selectedLanguage)
            ) ?? installed.find((extension) =>
              extension.id === baseExtensionId
              && canonicalLang(extension.lang) === canonicalLang(selectedLanguage)
            )
          : routeExtension
        const languageSuffix = selectedLanguage && canonicalLang(selectedLanguage) !== "all"
          ? ` (${selectedLanguage.toUpperCase()})`
          : ""
        selectedSourceLabel = selectedInstalledExtension?.displayName
          ?? (selectedSource?.extensionName ? `${selectedSource.extensionName}${languageSuffix}` : null)
        selectedSourceRequests = buildChapterSourceRequests(
          m.sources,
          extensionId,
          sourceEntryId,
          selectedLanguage,
          settingsState.settings.enabledExtensionLangs ?? ["all", "en", "pt-br"],
          settingsState.settings.extensionLanguageOrder ?? ["pt-br", "en", "all"],
          installed,
        )
      }

      const hasActiveSource = !!m.extensionId && !m.extensionRemovedAt
      const chapterLoad = seriesState.loadChapters(
        id,
        false,
        hasSource ? "if-empty" : (hasActiveSource ? "if-empty" : "never"),
        undefined,
        selectedSourceRequests ?? [],
      )
      void pullTracker(id, chapterLoad, selectedSourceRequests)
      return m
    } catch (e: any) {
      if (e?.name === 'AbortError') return null
      console.error('series: load failed', e)
      if (!manga) addToast({ kind: 'error', title: t('series.detail.loadFailed'), body: errorMessage(e) })
      return null
    } finally {
      if (!ctrl.signal.aborted) loadingManga = false
    }
  }

  let pulledMediaId: string | null = null
  async function pullTracker(id: string, initialChapterLoad: Promise<boolean>, sourceRequests?: readonly ChapterSourceRequest[]) {
    if (pulledMediaId === id || trackLinks.length === 0) return
    pulledMediaId = id
    try {
      trackLinks = await tsunagu.pullTracker(id)
      // A cache hit may predate a source sync, so retain the confirmation read
      // unless the first request actually refreshed the backend inventory.
      const firstLoadRefreshedBackend = await initialChapterLoad
      if (!firstLoadRefreshedBackend || trackerSyncNeedsChapterRefresh(seriesState.chaptersFor(id), trackLinks)) {
        await seriesState.loadChapters(id, true, "never", undefined, sourceRequests)
      }
    } catch (e) {
      console.error('pullTracker', e)
    }
  }

  async function reloadAfterSourceChange() {
    await open(true)
    void loadLibrary(true)
  }

  function titleMerge(id: string) {
    return {
      suggest: () => tsunagu.duplicateTitles(id),
      dismiss: (otherId: string) => tsunagu.dismissDuplicate(id, otherId),
      merge:   async (otherId: string, force: boolean) => {
        await tsunagu.mergeMedia(id, otherId, force)
        addToast({ kind: 'success', title: t('series.sources.merged') })
        await reloadAfterSourceChange()
      },
    }
  }

  function refreshTitle() {
    if (mediaId) cache.clear(CACHE_KEYS.MANGA(mediaId))
    void loadLibrary(true)
  }

  async function openFolderFresh() {
    const fresh = await open(true)
    if (fresh) await openMangaFolder(fresh)
  }

  $effect(() => {
    void extensionId; void sourceEntryId; void mid
    untrack(() => {
      manga = null
      mediaId = null
      seriesState.activeManga = null
      void open()
    })
  })

  let hadChapterOpen = false
  $effect(() => {
    const isOpen = seriesState.activeChapter !== null
    if (hadChapterOpen && !isOpen && mediaId) {
      const id = mediaId
      untrack(() => seriesState.loadChapters(id, true))
    }
    hadChapterOpen = isOpen
  })

  $effect(() => {
    const id = mediaId
    if (!id || id === prevMediaId) return
    if (chapterListEl && prevMediaId !== null) saveScroll(`series:${prevMediaId}`, chapterListEl.scrollTop)
    prevMediaId = id
    if (chapterListEl) chapterListEl.scrollTo({ top: getScroll(`series:${id}`) })
  })

  $effect(() => () => { openAbort?.abort() })

  async function toggleLibrary() {
    if (!manga || togglingLibrary || libraryFolderPickerOpen) return
    libraryFolderPickerOpen = true
  }

  async function enqueue(ch: Chapter, e: MouseEvent) {
    e.stopPropagation()
    if (!mediaId) return
    enqueueing = new Set(enqueueing).add(ch.id)
    const allowed = await downloadStore.enqueue(ch.id, mediaId)
    if (allowed) addToast({ kind: 'download', title: t('series.detail.downloadQueued'), body: ch.name })
    enqueueing.delete(ch.id); enqueueing = new Set(enqueueing)
    seriesState.loadChapters(mediaId, true)
  }

  async function enqueueMultiple(chapterIds: string[]) {
    if (!chapterIds.length || !mediaId) return
    if (!(await downloadStore.enqueueMany(chapterIds, mediaId))) return
    addToast({ kind: 'download', title: t('series.detail.downloadQueued'), body: t('series.detail.chaptersAdded', { count: chapterIds.length }) })
    seriesState.loadChapters(mediaId, true)
  }

  function markRead(chapterId: string, isRead: boolean) {
    return markBulk([chapterId], isRead)
  }

  async function markBulk(ids: string[], isRead: boolean) {
    if (!mediaId) return
    try {
      await markChaptersRead(mediaId, ids, isRead)
    } catch (e) {
      addToast({ kind: 'error', title: t(isRead ? 'series.detail.markReadFailed' : 'series.detail.markUnreadFailed'), body: errorMessage(e) })
    }
  }

  async function deleteChapterDownloads(ids: string[]) {
    if (!mediaId) return
    try {
      await downloadStore.deleteChapters(mediaId, ids)
    } catch (e) {
      addToast({ kind: 'error', title: t('series.detail.deleteFailed', { count: ids.length }), body: errorMessage(e) })
    }
  }

  async function deleteSelected() {
    await deleteChapterDownloads([...selectedIds].filter(id => chapters.find(c => c.id === id)?.downloaded))
    clearSelection()
  }

  async function downloadSelected() {
    await enqueueMultiple([...selectedIds].filter(id => !chapters.find(c => c.id === id)?.downloaded))
    clearSelection()
  }

  async function markSelectedRead(isRead: boolean) {
    await markBulk([...selectedIds], isRead)
    clearSelection()
  }

  const markAboveRead   = (i: number) => markBulk(sortedChapters.slice(0, i + 1).filter(c => !c.read).map(c => c.id), true)
  const markBelowRead   = (i: number) => markBulk(sortedChapters.slice(i).filter(c => !c.read).map(c => c.id), true)
  const markAboveUnread = (i: number) => markBulk(sortedChapters.slice(0, i + 1).filter(c => c.read).map(c => c.id), false)
  const markBelowUnread = (i: number) => markBulk(sortedChapters.slice(i).filter(c => c.read).map(c => c.id), false)

  async function deleteDownloaded(chapterId: string) {
    await deleteChapterDownloads([chapterId])
  }

  async function deleteAllDownloads() {
    const ids = chapters.filter(c => c.downloaded).map(c => c.id)
    if (!ids.length) return
    deletingAll = true
    try { await deleteChapterDownloads(ids) }
    finally { deletingAll = false }
  }

  async function refreshChapters() {
    if (refreshing || isLocal || !mediaId) return
    if (!inLibrary) { addToast({ kind: 'error', title: t('series.detail.addToLibraryFirst'), body: t('series.detail.refreshNotInLibrary') }); return }
    const id = mediaId
    refreshing = true
    try {
      // loadChapters already owns the sync + stored-chapter fallback; avoid syncing twice.
      await seriesState.loadChapters(id, true, manga?.extensionId && !manga.extensionRemovedAt ? 'force' : 'never')
      const syncError = seriesState.chapterError(id)
      if (syncError) throw new Error(syncError)
      addToast({ kind: 'success', title: t('series.detail.chaptersRefreshed'), body: t('series.detail.chaptersAvailable', { count: seriesState.chaptersFor(id).length }) })
    } catch (e) {
      addToast({ kind: 'error', title: t('series.detail.refreshFailed'), body: errorMessage(e) })
    } finally {
      refreshing = false
    }
  }

  async function retryChapterLoad() {
    if (!mediaId || loadingChapters) return
    await seriesState.loadChapters(mediaId, true, manga?.extensionId && !manga.extensionRemovedAt ? 'force' : 'never')
  }

  function buildCtxItems(ch: Chapter, idx: number): MenuEntry[] {
    const above = sortedChapters.slice(0, idx + 1)
    const below = sortedChapters.slice(idx)
    const last  = sortedChapters.length - 1
    const anime  = manga?.contentType === 'ANIME'
    const items: MenuEntry[] = [
      { label: ch.read ? t(anime ? 'series.menu.markUnwatched' : 'series.menu.markUnread') : t(anime ? 'series.menu.markWatched' : 'series.menu.markRead'), icon: ch.read ? Circle : CheckCircle, onClick: () => markRead(ch.id, !ch.read) },
      { label: t('series.menu.select'), icon: CheckSquare, onClick: () => { const next = new Set(selectedIds); next.add(ch.id); selectedIds = next } },
      { separator: true },
      { label: t(anime ? 'series.menu.markAboveWatched' : 'series.menu.markAboveRead'),   icon: ArrowFatLinesUp,   onClick: () => markAboveRead(idx),   disabled: above.filter(c => !c.read).length === 0 },
      { label: t(anime ? 'series.menu.markAboveUnwatched' : 'series.menu.markAboveUnread'), icon: ArrowFatLineUp,    onClick: () => markAboveUnread(idx), disabled: above.filter(c => c.read).length === 0 },
      { separator: true },
      { label: t(anime ? 'series.menu.markBelowWatched' : 'series.menu.markBelowRead'),   icon: ArrowFatLinesDown, onClick: () => markBelowRead(idx),   disabled: idx === last || below.filter(c => !c.read).length === 0 },
      { label: t(anime ? 'series.menu.markBelowUnwatched' : 'series.menu.markBelowUnread'), icon: ArrowFatLineDown,  onClick: () => markBelowUnread(idx), disabled: idx === last || below.filter(c => c.read).length === 0 },
    ]
    if (!isLocal && mediaId) {
      const id = mediaId
      items.push(
        { separator: true },
        { label: ch.downloaded ? t('series.menu.deleteDownload') : t('series.menu.download'), icon: ch.downloaded ? Trash : Download, danger: ch.downloaded, onClick: () => ch.downloaded ? deleteDownloaded(ch.id) : downloadStore.enqueue(ch.id, id) },
        { separator: true },
        { label: t('series.menu.downloadNext5'), icon: DownloadSimple, onClick: () => enqueueMultiple(sortedChapters.slice(idx, idx + 5).filter(c => !c.downloaded).map(c => c.id)) },
        { label: t('series.menu.downloadAllFromHere'),    icon: DownloadSimple, onClick: () => enqueueMultiple(sortedChapters.slice(idx).filter(c => !c.downloaded).map(c => c.id)) },
      )
    }
    return items
  }

  function enqueueNext(n: number) {
    if (!continueChapter) return
    const idx = sortedChapters.indexOf(continueChapter.chapter)
    if (idx < 0) return
    enqueueMultiple(sortedChapters.slice(idx, idx + n).filter(c => !c.downloaded).map(c => c.id))
  }

  async function toggleFolder(folder: Folder) {
    if (!mediaId) return
    const inFolder = mangaFolders.some(f => f.id === folder.id)
    try {
      await setInFolder(mediaId, folder.id, !inFolder)
    } catch (e) {
      addToast({ kind: 'error', title: t('series.detail.folderFailed'), body: errorMessage(e) })
    }
  }

  async function createNewFolder(name: string) {
    if (!name || !mediaId) return
    try {
      const folder = await createFolder(name)
      await setInFolder(mediaId, folder.id, true)
    } catch (e) {
      addToast({ kind: 'error', title: t('series.detail.folderFailed'), body: errorMessage(e) })
    }
  }
</script>

<div class="root" role="presentation">

  {#if isMigrationCandidate && seriesState.migrationSession?.target}
    <div class="migration-return-banner">
      <span>{t('shared.migrate.viewingCandidate')}: <strong>{seriesState.migrationSession.target.title}</strong></span>
      <div class="migration-return-actions">
        {#if seriesState.migrationSession.mode === 'switch'}
          <button type="button" onclick={useMigrationCandidate}>{t('shared.migrate.useAsTarget')}</button>
        {/if}
        <button type="button" onclick={() => history.back()}>{t('shared.migrate.returnToSearch')}</button>
      </div>
    </div>
  {/if}

  <div class="detail-content" class:ambience-active={titleAmbienceEnabled}>
  {#if titleAmbienceEnabled && titleAmbienceCover}
    <CoverAmbience src={titleAmbienceCover} mediaId={manga?.id} variant="title" />
  {/if}
  <SeriesHeader
    ambienceActive={titleAmbienceEnabled}
    {isLocal}
    {manga}
    sourceLabelOverride={selectedSourceLabel}
    {loadingManga}
    totalCount={progress.total}
    {readCount}
    {progressPct}
    {downloadedCount}
    {deletingAll}
    {continueChapter}
    {hasAnyAutomation}
    {linkedIds}
    {mangaFolders}
    {inLibrary}
    togglingLibrary={togglingLibrary || libraryFolderPickerOpen}
    trackLinkCount={trackLinks.length}
    onRead={(cc) => { if (manga) seriesState.openReaderForChapter(cc.chapter, manga) }}
    onToggleLibrary={toggleLibrary}
    onDeleteAll={deleteAllDownloads}
    onMigrateOpen={beginMigrationSearch}
    onSourcesOpen={() => sourcesOpen = true}
    onAutoOpen={() => autoOpen = true}
    onTrackerOpen={() => trackerOpen = true}
    onMetadataOpen={() => metadataOpen = true}
    onLinkPickerOpen={() => linkPickerOpen = true}
    onCoverPickerOpen={() => coverPickerOpen = true}
    onGenreClick={(genre) => goto(`/browse?genre=${encodeURIComponent(genre)}`)}
    onMetadataSearch={(value) => goto(`/browse?tab=keyword&q=${encodeURIComponent(value)}`)}
  />

  <div class="list-wrap" bind:this={chapterListEl}>
    <SeriesActions
      {isLocal}
      {chapters}
      {sortedChapters}
      sortMode={chapterSortMode}
      sortDir={chapterSortDir}
      readFilter={chapterReadFilter}
      downloadFilter={chapterDownloadFilter}
      bookmarkFilter={chapterBookmarkFilter}
      {viewMode}
      {downloadedCount}
      {totalCount}
      {deletingAll}
      {hasSelection}
      selectedCount={selectedIds.size}
      {continueChapter}
      {availableScanlators}
      {scanlatorFilter}
      {scanlatorBlacklist}
      {scanlatorForce}
      allFolders={libraryState.folders}
      {mangaFolders}
      catsLoading={libraryState.loading}
      {refreshing}
      onViewModeToggle={() => updateSettings({ chapterViewMode: viewMode === 'list' ? 'grid' : 'list' })}
      onDownloadSelected={downloadSelected}
      onDeleteSelected={deleteSelected}
      onMarkSelectedRead={markSelectedRead}
      onClearSelection={clearSelection}
      onEnqueueNext={enqueueNext}
      onEnqueueMultiple={enqueueMultiple}
      onDeleteAll={deleteAllDownloads}
      onRefresh={refreshChapters}
      onToggleFolder={toggleFolder}
      onCreateFolder={createNewFolder}
      onSetScanlatorFilter={(v) => set('scanlatorFilter', v)}
      onSetScanlatorBlacklist={(v) => set('scanlatorBlacklist', v)}
      onSetScanlatorForce={(v) => set('scanlatorForce', v)}
      onSortModeChange={(v) => { set('chapterSortMode', v); clearSelection() }}
      onSortDirChange={(v) => { set('chapterSortDir', v); clearSelection() }}
      onSetReadFilter={(v) => { set('chapterReadFilter', v); clearSelection() }}
      onSetDownloadFilter={(v) => { set('chapterDownloadFilter', v); clearSelection() }}
      onSetBookmarkFilter={(v) => { set('chapterBookmarkFilter', v); clearSelection() }}
      onOpenFolder={openFolderFresh}
      onJumpToChapter={(id) => chapterListRef?.scrollToChapter(id)}
      mediaId={mediaId ?? ""}
      onOpenBookmark={(ch, page) => { if (!manga) return; readerState.jumpTo = { chapterId: ch.id, page }; seriesState.openReaderForChapter(ch, manga) }}
    />

    {#if chapterError}
      <div class="chapter-sync-error" role="alert" aria-live="assertive">
        <span>{chapterError}</span>
        <button type="button" disabled={loadingChapters} onclick={retryChapterLoad}>
          {loadingChapters ? t('common.loading') : t('common.retry')}
        </button>
      </div>
    {/if}

    <div class="chapter-gap-summary" role="status" aria-live="polite">
      {#if chapterGapSummary.state === 'loading'}
        <span>{t('series.chapterList.gapsChecking')}</span>
      {:else if chapterGapSummary.state === 'unavailable'}
        <span>{t('series.chapterList.gapsUnavailable')}</span>
      {:else if chapterGapSummary.state === 'inconclusive'}
        <span>{t('series.chapterList.gapsInconclusive')}</span>
      {:else if chapterGapSummary.state === 'ready' && chapterGapSummary.missingChapterCount === 0}
        <span>{t('series.chapterList.gapsNone')}</span>
      {:else if chapterGapSummary.state === 'ready'}
        <strong>{t('series.chapterList.gapsSummary', { count: chapterGapSummary.missingChapterCount })}</strong>
        {#each chapterGapSummary.ranges as gap (gap.after + '-' + gap.before)}
          <span class="chapter-gap-range">{t('series.chapterList.gapRange', { count: gap.missingCount, first: gap.firstMissing, last: gap.lastMissing, after: gap.after, before: gap.before })}</span>
        {/each}
      {/if}
    </div>

    <ChapterList
      bind:this={chapterListRef}
      sortedChapters={visibleChapters}
      chapterGapRanges={chapterGapSummary.state === 'ready' ? chapterGapSummary.ranges : []}
      showGapMarkers={chapterGapSummary.state === 'ready' && chapterSortMode === 'chapterNumber' && !hasActiveStatusFilters}
      gapSortDir={chapterSortDir}
      {viewMode}
      {loadingChapters}
      filtersActive={hasActiveStatusFilters}
      {selectedIds}
      {enqueueing}
      {isLocal}
      onOpen={(ch) => { if (manga) seriesState.openReaderForChapter(ch, manga) }}
      onToggleSelect={toggleSelect}
      onEnqueue={enqueue}
      onDeleteDownload={deleteDownloaded}
      {buildCtxItems}
    />
  </div>
  </div>
</div>

{#if libraryFolderPickerOpen && manga}
  <LibraryFolderPicker
    mediaId={manga.id}
    title={manga.title}
    onClose={() => libraryFolderPickerOpen = false}
    inLibrary={inLibrary}
    onAdded={(folder) => addToast({ kind: 'success', title: t('series.detail.addedToLibrary'), body: folder.name })}
    onRemovedFromLibrary={() => addToast({ kind: 'success', title: t('series.detail.removedFromLibrary') })}
  />
{/if}

{#if autoOpen && manga}
  <AutomationPanel mediaId={manga.id} {manga} onClose={() => autoOpen = false} />
{/if}

{#if trackerOpen && manga}
  <TrackerPanel
    mediaId={manga.id}
    {manga}
    links={trackLinks}
    onChanged={refreshTitle}
    onClose={() => trackerOpen = false}
  />
{/if}


{#if metadataOpen && manga}
  <MetadataMatchPanel
    {manga}
    mediaId={manga.id}
    metadata={(manga.metadata ?? null) as import("#lib/server-adapters/types.ts").MediaMetadata | null}
    onChanged={(m) => { if (manga) manga.metadata = m; refreshTitle() }}
    onClose={() => metadataOpen = false}
  />
{/if}

{#if linkPickerOpen && manga}
  <SeriesLinkPanel {manga} onClose={() => linkPickerOpen = false}
    merge={manga.sources ? titleMerge(manga.id) : undefined} />
{/if}

{#if coverPickerOpen && manga}
  <CoverPickerPanel
    {manga}
    anilistCoverUrl={manga.metadata?.coverUrl ?? null}
    sourceCovers={(manga.sources ?? []).filter(s => !s.active && s.coverUrl).map(s => ({ url: s.coverUrl as string, label: s.extensionName }))}
    onApplied={(url) => {
      if (manga) {
        const thumbnailUrl = url ?? "";
        manga.thumbnailUrl = thumbnailUrl;
        libraryState.patchItem(manga.id, () => ({ thumbnailUrl }));
      }
      refreshTitle();
    }}
    onClose={() => coverPickerOpen = false}
  />
{/if}

{#if migrateOpen && manga}
  <MigrateModal
    {manga}
    currentChapters={seriesState.chaptersFor(manga.id)}
    sourceRouteExtensionId={extensionId}
    sourceRouteEntryId={sourceEntryId}
    onShowEntry={(destination) => { migrateOpen = false; goto(seriesHref(destination)) }}
    onReturnToSearch={returnToMigrationSearch}
    onClose={() => { migrateOpen = false; clearMigrationSession() }}
    onMigrated={(newManga) => { migrateOpen = false; clearMigrationSession(); goto(seriesHref(newManga), { replaceState: true, invalidateAll: true }) }}
  />
{/if}

{#if sourcesOpen && manga && manga.sources}
  <SourcesPanel
    mediaId={manga.id}
    title={manga.title}
    sources={manga.sources}
    onChanged={reloadAfterSourceChange}
    onAddSource={() => { seriesState.migrationSession = null; addSourceOpen = true }}
    onSplit={() => addToast({ kind: 'success', title: t('series.sources.splitDone'), body: t('series.sources.splitDoneBody') })}
    onClose={() => sourcesOpen = false}
  />
{/if}

{#if addSourceOpen && manga}
  <MigrateModal
    {manga}
    mode="add"
    currentChapters={seriesState.chaptersFor(manga.id)}
    sourceRouteExtensionId={extensionId}
    sourceRouteEntryId={sourceEntryId}
    onShowEntry={(destination) => { addSourceOpen = false; goto(seriesHref(destination)) }}
    onClose={() => { addSourceOpen = false; clearMigrationSession() }}
    onMigrated={() => { addSourceOpen = false; seriesState.migrationSession = null; void reloadAfterSourceChange() }}
  />
{/if}

<style>
  .root { display: flex; flex-direction: column; height: 100%; overflow: hidden; animation: screenIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) both; }
  .detail-content { display: flex; flex: 1; min-height: 0; min-width: 0; overflow: hidden; position: relative; }
  .detail-content.ambience-active .list-wrap { position: relative; z-index: 1; background: transparent; }
  .migration-return-banner { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding: 8px var(--sp-4); border-bottom: 1px solid var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); font-size: var(--text-xs); flex-shrink: 0; }
  .migration-return-banner strong { font-weight: var(--weight-semibold); }
  .migration-return-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .migration-return-banner button { flex-shrink: 0; padding: 5px 9px; border: 1px solid var(--accent-dim); border-radius: var(--radius-md); background: transparent; color: var(--accent-fg); font-family: var(--font-ui); font-size: var(--text-2xs); cursor: pointer; }
  .migration-return-banner button:hover { background: var(--accent-dim); }
  .migration-return-actions button:first-child { border-color: var(--accent); background: var(--accent-muted); color: var(--accent-fg); }
  .list-wrap { flex: 1; display: flex; flex-direction: column; overflow: hidden; min-width: 0; }
  .chapter-sync-error { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); flex-shrink: 0; padding: 7px var(--sp-4); border-bottom: 1px solid var(--color-error); color: var(--color-error); font-family: var(--font-ui); font-size: var(--text-xs); line-height: 1.45; }
  .chapter-sync-error span { min-width: 0; overflow-wrap: anywhere; }
  .chapter-sync-error button { flex-shrink: 0; padding: 5px 9px; border: 1px solid currentColor; border-radius: var(--radius-md); background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .chapter-sync-error button:disabled { opacity: .55; cursor: default; }
  .chapter-gap-summary { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 12px; flex-shrink: 0; padding: 6px var(--sp-4); border-bottom: 1px solid var(--border-dim); color: var(--text-muted); font-family: var(--font-ui); font-size: var(--text-2xs); line-height: 1.45; }
  .chapter-gap-summary strong { color: var(--color-warning, #d6a45c); font-weight: var(--weight-semibold); }
  .chapter-gap-range { white-space: nowrap; color: var(--text-faint); }
  @keyframes drawerIn { from { opacity: 0; transform: translateX(-12px) } to { opacity: 1; transform: translateX(0) } }
</style>
