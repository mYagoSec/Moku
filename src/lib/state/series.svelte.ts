import type { Manga, Chapter }                      from '#lib/types/index.ts'
import type { SourceMigrationDraft } from '#lib/components/extensions/lib/sourceMigrationDraft.ts'
import type { BookmarkEntry } from '#lib/types/history.ts'
import type { MangaPrefs } from '#lib/types/settings.ts'
import { DEFAULT_MANGA_PREFS }                            from '#lib/types/settings.ts'
import { settingsState, updateSettings }              from '#lib/state/settings.svelte.ts'
import { tsunagu }                                    from '#lib/server-adapters/tsunagu/index.ts'
import type { Extension, LibraryEntry, Chapter as TsunaguChapter, ReadingProgress } from '#lib/server-adapters/types.ts'
import { buildChapterList, buildReaderChapterList, deriveChapterNumber } from '#lib/core/chapterList.ts'
import { clearPageCache }                             from '#lib/core/cache/pageCache.ts'
import { cache, CACHE_KEYS }                         from '#lib/core/cache/queryCache.ts'
import { mapEntryToManga }                          from '#lib/core/manga.ts'
import { adoptLegacyKeys }                          from '#lib/state/library.svelte.ts'
import { sourceErrorInfo }                            from '#lib/core/sourceErrors.ts'
import { loadBookmarks, saveBookmarks }           from '#lib/core/persistence/persist.ts'
import { goto }                                       from '$app/navigation'
import { t }                                          from '#lib/i18n/index.svelte.ts'
import { recordPerformanceSample, startPerformanceSpan } from '#lib/core/performance/performanceMetrics.ts'
import { shouldSyncRemoteChapterInventory, type ChapterSyncMode } from '#lib/core/seriesChapterSync.ts'
import { sameChapterLoadRequest, type ChapterLoadRequest } from '#lib/core/chapterLoadRequest.ts'
import { readingProgressFromChapters } from '#lib/core/chapterProgress.ts'
import { findSourceChapterSyncTimestamp } from '#lib/components/browse/lib/sourceChapterStats.ts'
import { selectSeriesCacheEvictions } from '#lib/core/seriesCache.ts'
import type { ChapterSourceRequest } from '#lib/core/chapterSourceSelection.ts'

const MAX_CACHED_SERIES_CHAPTERS = 24
const CHAPTER_TTL_MS = 2 * 60 * 1000
const SERIES_TTL_MS  = 5 * 60 * 1000

export function seriesHref(m: { id: string; extensionId?: string; sourceEntryId?: string }): string {
  const mid = encodeURIComponent(m.id)
  if (!m.extensionId || !m.sourceEntryId) return `/series/_/_?mid=${mid}`
  return `/series/${encodeURIComponent(m.extensionId)}/${encodeURIComponent(m.sourceEntryId)}?mid=${mid}`
}

export interface MigrationSearchHit {
  id: string;
  sourceEntryId: string;
  title: string;
  coverUrl: string | null;
  similarity: number;
  extension: Extension;
}

export interface MigrationSearchSession {
  sourceMediaId: string;
  sourceExtensionId: string;
  sourceEntryId: string;
  mode: "switch" | "add";
  query: string;
  contentType?: Manga["contentType"];
  stage: "search" | "candidate" | "confirm";
  results: MigrationSearchHit[];
  searchErrors: { source: Extension; message: string }[];
  selectedExtensionId: string | null;
  selectedLang: string;
  resultsScrollTop: number;
  target: { mediaId: string; extensionId: string; sourceEntryId: string; title: string; coverUrl?: string | null } | null;
  sourceChapterCount?: number;
}

export interface BatchMigrationSearchTitle {
  id: string;
  title: string;
  thumbnailUrl: string;
  contentType?: string | null;
}

/** In-memory handoff between source-library batch review and Global Search. */
export interface BatchMigrationSearchSession {
  stage: "search" | "return";
  sourceId: string;
  sourceName: string;
  sourceIconUrl: string;
  packageName: string;
  contentType?: string | null;
  manga: BatchMigrationSearchTitle[];
  currentIndex: number;
  draft: SourceMigrationDraft;
}

// Old links and bookmarks name a title as "extension:sourceId"; the server knows its media id.
export async function resolveMediaId(raw: string): Promise<string> {
  const sep = raw.indexOf(':')
  if (sep < 0) return raw

  const finishMeasurement = startPerformanceSpan('series.resolve_media_id')
  try {
    const result = await tsunagu.mangaInfo(raw.slice(0, sep), raw.slice(sep + 1), false)
    finishMeasurement('success')
    return result.id
  } catch (error) {
    finishMeasurement('error')
    throw error
  }
}

function mapChapter(
	c: TsunaguChapter,
	mangaId: string,
	fallbackOrder: number,
	sourceLanguage?: string | null,
	sourceOrderOverride?: number,
): Chapter {
	return {
		id: c.id,
		name: c.title ?? '',
		chapterNumber: deriveChapterNumber(c.number, c.title ?? ''),
		sourceChapterNumber: c.number,
		sourceOrder: sourceOrderOverride ?? c.sourceOrder ?? fallbackOrder,
		read: c.completed ?? false,
		downloaded: c.downloaded ?? (c.download?.status === 'DONE'),
		bookmarked: false,
		pageCount: c.pageCount ?? 0,
		pdfSource: c.pdfSource ?? false,
		pages: [],
		mangaId,
		uploadDate: c.uploadedAt,
		scanlator: c.scanlator ?? null,
		sourceLanguage: sourceLanguage && sourceLanguage !== "unknown" ? sourceLanguage : null,
	}
}

// Pages read come from the server, so an unfinished chapter shows where it stopped on any device.
function applyProgress(chapters: Chapter[], progress: ReadingProgress[] | undefined): Chapter[] {
	if (!progress?.length) return chapters
	const byChapter = new Map(progress.map(p => [p.chapterId, p]))
	return chapters.map(c => {
		const p = byChapter.get(c.id)
		if (!p || p.completed || p.progress <= 0 || !c.pageCount) return c
		return { ...c, lastPageRead: Math.max(1, Math.round(p.progress * c.pageCount)) }
	})
}

export interface ResumePoint { chapterId: string; pageNumber: number; offset: number; savedAt: number }

class SeriesStore {
  activeManga         = $state<Manga | null>(null)
  previewManga        = $state<Manga | null>(null)
  activeChapter       = $state<Chapter | null>(null)
  bookmarks           = $state<BookmarkEntry[]>([])
  migrationSession    = $state<MigrationSearchSession | null>(null)
  batchMigrationSearchSession = $state<BatchMigrationSearchSession | null>(null)

  #resume      = $state<Map<string, ResumePoint>>(new Map())
  #rawChapters = $state<Map<string, Chapter[]>>(new Map())
  #fetchedAt   = new Map<string, number>()
  #lastUsed    = new Map<string, number>()
  #cacheClock  = 0
  #abortCtrls  = new Map<string, AbortController>()
  #chapterLoads = new Map<string, { request: ChapterLoadRequest; promise: Promise<boolean> }>()
  #sourceRequests = new Map<string, readonly ChapterSourceRequest[]>()
  #sourceSignatures = new Map<string, string>()
  #loading     = $state<Set<string>>(new Set())
  #errors      = $state<Map<string, string>>(new Map())

  readonly activeChapterList = $derived.by(() => {
    const id = this.activeManga?.id
    if (id == null) return []
    const globals = settingsState.settings
    const prefs = this.prefsFor(id)
    const bookmarkedIds = new Set(this.bookmarks.filter((bookmark) => bookmark.mangaId === id).map((bookmark) => bookmark.chapterId))
    const chapters = this.chaptersFor(id).map((chapter) => ({
      ...chapter,
      bookmarked: bookmarkedIds.has(chapter.id),
    }))
    return buildChapterList(chapters, {
      ...scanlatorPrefs(prefs),
      sortMode: prefs.chapterSortMode ?? globals.chapterSortMode,
      sortDir: prefs.chapterSortDir ?? globals.chapterSortDir,
    })
  })

  readonly readerChapterList = $derived.by(() => {
    const id = this.activeManga?.id
    if (id == null) return []
    return buildReaderChapterList(this.chaptersFor(id), scanlatorPrefs(this.prefsFor(id)))
  })

  chaptersFor(mediaId: string): Chapter[] {
    const chapters = this.#rawChapters.get(mediaId)
    if (chapters) this.#touchChapterCache(mediaId)
    return chapters ?? []
  }
  isLoadingChapters(mediaId: string)      { return this.#loading.has(mediaId) }
  chapterError(mediaId: string)           { return this.#errors.get(mediaId) ?? null }

  async loadChapters(
    mediaId: string,
    force = false,
    syncMode: ChapterSyncMode = 'never',
    chaptersSyncedAt?: string | null,
    sourceRequests?: readonly ChapterSourceRequest[],
  ): Promise<boolean> {
    if (sourceRequests) this.#sourceRequests.set(mediaId, [...sourceRequests])
    const effectiveSources = sourceRequests ?? this.#sourceRequests.get(mediaId)
    const sourceSignature = effectiveSources?.length
      ? JSON.stringify(effectiveSources.map(({ extensionId, externalId, language }) => [extensionId, externalId, language]))
      : ''
    const previousSourceSignature = this.#sourceSignatures.get(mediaId) ?? ''
    if (this.#rawChapters.has(mediaId) && previousSourceSignature !== sourceSignature) {
      // Never leave the previous language visible while the newly selected
      // source set is still loading. A failed request also stays retryable.
      this.#rawChapters = new Map(this.#rawChapters).set(mediaId, [])
      this.#sourceSignatures.set(mediaId, sourceSignature)
      this.#fetchedAt.delete(mediaId)
    }
    const request: ChapterLoadRequest = { force, syncMode, chaptersSyncedAt, sourceSignature }
    const pending = this.#chapterLoads.get(mediaId)
    if (pending && sameChapterLoadRequest(pending.request, request)) return pending.promise

    if (!force && this.#isFresh(mediaId, sourceSignature)
      && (!effectiveSources?.length || !shouldSyncRemoteChapterInventory(syncMode, this.chaptersFor(mediaId).length, chaptersSyncedAt))) {
      recordPerformanceSample('series.chapter_inventory', 0, 'cache_hit')
      return false
    }

    const promise = this.#loadChaptersNow(mediaId, syncMode, chaptersSyncedAt, effectiveSources, sourceSignature)
    const current = { request, promise }
    this.#chapterLoads.set(mediaId, current)
    try {
      return await promise
    } finally {
      if (this.#chapterLoads.get(mediaId) === current) this.#chapterLoads.delete(mediaId)
    }
  }

  async #loadChaptersNow(
    mediaId: string,
    syncMode: ChapterSyncMode,
    chaptersSyncedAt?: string | null,
    sourceRequests?: readonly ChapterSourceRequest[],
    sourceSignature = '',
  ): Promise<boolean> {
    let loadedFromBackend = false
    const finishMeasurement = startPerformanceSpan('series.chapter_inventory')
    let measurementStatus: 'success' | 'error' | 'cancelled' | 'partial' = 'success'

    this.#abortCtrls.get(mediaId)?.abort()
    const ctrl = new AbortController()
    this.#abortCtrls.set(mediaId, ctrl)

    this.#loading = new Set([...this.#loading, mediaId])
    this.#errors  = new Map(this.#errors)
    this.#errors.delete(mediaId)

    try {
      // Chapters and their reading progress are fetched together through the
      // Chapter.readingProgress DataLoader. If source metadata explicitly says its
      // inventory is unsynced, call SyncChapters directly instead of first asking
      // SQLite for a list we already know is missing.
      if (sourceRequests?.length) {
        const sourceResults = await Promise.all(sourceRequests.map(async (source, sourceIndex) => {
          let syncError: unknown = null
          if (source.available && syncMode === 'if-empty' && source.chaptersSyncedAt === null) {
            try {
              const resolved = await tsunagu.resolveMediaEntry(source.extensionId, source.externalId, true)
              if (resolved && resolved.id !== mediaId) {
                throw new Error(`Source ${source.extensionId} resolved to a different title`)
              }
            } catch (error) {
              if (ctrl.signal.aborted) throw error
              syncError = error
            }
          }
          try {
            const rows = await tsunagu.chapters(mediaId, { extensionId: source.extensionId, externalId: source.externalId })
            return { source, sourceIndex, rows, syncError, fetchError: null as unknown }
          } catch (fetchError) {
            return { source, sourceIndex, rows: [] as TsunaguChapter[], syncError, fetchError }
          }
        }))
        if (ctrl.signal.aborted) { measurementStatus = 'cancelled'; return false }
        const loaded = sourceResults.filter((result) => result.fetchError === null)
        if (loaded.length === 0) {
          throw sourceResults.find((result) => result.fetchError)?.fetchError ?? new Error('No source chapters could be loaded')
        }
        const combined = loaded.flatMap(({ source, sourceIndex, rows }) => rows.map((chapter, index) => ({
          chapter,
          language: source.language,
          order: sourceIndex * 1_000_000 + (chapter.sourceOrder ?? index),
        })))
        const seenChapterIds = new Set<string>()
        const unique = combined.filter((item) => {
          if (seenChapterIds.has(item.chapter.id)) return false
          seenChapterIds.add(item.chapter.id)
          return true
        })
        const rawChapters = unique.map((item) => item.chapter)
        const readingProgress = readingProgressFromChapters(rawChapters)
        this.#setChapters(
          mediaId,
          applyProgress(unique.map((item, index) => mapChapter(item.chapter, mediaId, index, item.language, item.order)), readingProgress),
          sourceSignature,
        )
        loadedFromBackend = true
        void this.#loadResumePoint(mediaId)

        const sourceErrors = sourceResults.flatMap((result) => [
          ...(result.syncError ? [result.syncError] : []),
          ...(result.fetchError ? [result.fetchError] : []),
        ])
        if (sourceErrors.length) {
          measurementStatus = 'partial'
          const firstError = sourceErrors[0]
          const info = sourceErrorInfo(firstError)
          const message = info
            ? (info.cloudflare ? t('series.errors.cloudflare') : `${info.label} — ${info.message}`)
            : (firstError instanceof Error ? firstError.message : String(firstError))
          this.#errors = new Map(this.#errors).set(mediaId, message)
        }
        return true
      }

      let storedChapters: TsunaguChapter[] = []
      let chapters: TsunaguChapter[] = []
      let syncError: unknown = null
      const sourceKnownUnsynced = syncMode === 'if-empty' && chaptersSyncedAt === null

      if (sourceKnownUnsynced) {
        try {
          chapters = await tsunagu.syncChapters(mediaId)
          storedChapters = chapters
        } catch (error) {
          if (ctrl.signal.aborted) { measurementStatus = 'cancelled'; return false }
          syncError = error
          measurementStatus = 'partial'
          storedChapters = await tsunagu.chapters(mediaId)
          chapters = storedChapters
        }
      } else {
        storedChapters = await tsunagu.chapters(mediaId)
        chapters = storedChapters
        if (shouldSyncRemoteChapterInventory(syncMode, storedChapters.length, chaptersSyncedAt)) {
          try {
            // Older servers without source sync metadata use the local list as a fallback.
            chapters = await tsunagu.syncChapters(mediaId)
          } catch (error) {
            if (ctrl.signal.aborted) { measurementStatus = 'cancelled'; return false }
            syncError = error
            measurementStatus = 'partial'
            chapters = storedChapters
          }
        }
      }
      if (ctrl.signal.aborted) { measurementStatus = 'cancelled'; return false }

      const readingProgress = readingProgressFromChapters(chapters)
      this.#setChapters(mediaId, applyProgress(chapters.map((c, i) => mapChapter(c, mediaId, i)), readingProgress))
      loadedFromBackend = true
      void this.#loadResumePoint(mediaId)

      if (syncError) {
        const info = sourceErrorInfo(syncError)
        const msg = info
          ? (info.cloudflare ? t('series.errors.cloudflare') : `${info.label} — ${info.message}`)
          : (syncError instanceof Error ? syncError.message : String(syncError))
        this.#errors = new Map(this.#errors).set(mediaId, msg)
      }
    } catch (e: unknown) {
      if ((e as { name?: string }).name === 'AbortError') { measurementStatus = 'cancelled'; return false }
      measurementStatus = 'error'
      const info = sourceErrorInfo(e)
      const msg = info
        ? (info.cloudflare ? t('series.errors.cloudflare') : `${info.label} — ${info.message}`)
        : (e instanceof Error ? e.message : String(e))
      this.#errors = new Map(this.#errors).set(mediaId, msg)
    } finally {
      finishMeasurement(measurementStatus)
      // Only the latest request owns this media's loading flag. An older
      // aborted request must not clear the state of its replacement.
      if (this.#abortCtrls.get(mediaId) === ctrl) {
        this.#abortCtrls.delete(mediaId)
        const next = new Set(this.#loading)
        next.delete(mediaId)
        this.#loading = next
        this.#pruneChapterCache()
      }
    }
    return loadedFromBackend
  }

  #touchChapterCache(mediaId: string) {
    this.#lastUsed.set(mediaId, ++this.#cacheClock)
  }

  #protectedChapterCacheIds(): Set<string> {
    const protectedIds = new Set(this.#loading)
    if (this.activeManga?.id) protectedIds.add(this.activeManga.id)
    if (this.previewManga?.id) protectedIds.add(this.previewManga.id)
    return protectedIds
  }

  #pruneChapterCache() {
    const evictions = selectSeriesCacheEvictions(
      [...this.#rawChapters.keys()].map(mediaId => ({
        mediaId,
        lastUsed: this.#lastUsed.get(mediaId) ?? 0,
      })),
      MAX_CACHED_SERIES_CHAPTERS,
      this.#protectedChapterCacheIds(),
    )
    if (!evictions.length) return

    const nextChapters = new Map(this.#rawChapters)
    let nextResume = this.#resume
    let nextErrors = this.#errors
    for (const mediaId of evictions) {
      for (const chapter of nextChapters.get(mediaId) ?? []) clearPageCache(chapter.id)
      nextChapters.delete(mediaId)
      this.#fetchedAt.delete(mediaId)
      this.#sourceSignatures.delete(mediaId)
      this.#sourceRequests.delete(mediaId)
      this.#lastUsed.delete(mediaId)

      if (nextResume.has(mediaId)) {
        if (nextResume === this.#resume) nextResume = new Map(this.#resume)
        nextResume.delete(mediaId)
      }
      if (nextErrors.has(mediaId)) {
        if (nextErrors === this.#errors) nextErrors = new Map(this.#errors)
        nextErrors.delete(mediaId)
      }
    }
    this.#rawChapters = nextChapters
    this.#resume = nextResume
    this.#errors = nextErrors
  }

  #setChapters(mediaId: string, chapters: Chapter[], sourceSignature = '') {
    this.#rawChapters = new Map(this.#rawChapters).set(mediaId, chapters)
    this.#sourceSignatures.set(mediaId, sourceSignature)
    this.#fetchedAt.set(mediaId, Date.now())
    this.#touchChapterCache(mediaId)
    this.#pruneChapterCache()
  }

  #isFresh(mediaId: string, sourceSignature = ''): boolean {
    return this.#rawChapters.has(mediaId)
      && (this.#sourceSignatures.get(mediaId) ?? '') === sourceSignature
      && Date.now() - (this.#fetchedAt.get(mediaId) ?? 0) < CHAPTER_TTL_MS
  }

  // The server's resume point holds the exact page, which progress alone can't give.
  async #loadResumePoint(mediaId: string) {
    const rp = await tsunagu.resumePoint(mediaId).catch(() => null)
    if (!rp?.page || rp.completed) return
    const page = rp.page
    const chapter = this.chaptersFor(mediaId).find(c => c.id === rp.chapterId)
    if (!chapter) return
    this.patchChapters(mediaId, cs => cs.map(c => c.id === rp.chapterId ? { ...c, lastPageRead: page } : c))
    const savedAt = Date.parse(rp.updatedAt) || 0
    if ((this.#resume.get(mediaId)?.savedAt ?? 0) >= savedAt) return
    // Progress carries how far into the page you were; older apps sent page / total, which decodes to a whole page.
    const into = chapter.pageCount ? rp.progress * chapter.pageCount - (page - 1) : 0
    const offset = into > 0 && into < 0.995 ? into : 0
    this.#resume = new Map(this.#resume).set(mediaId, { chapterId: rp.chapterId, pageNumber: page, offset, savedAt })
  }

  resumeFor(mediaId: string): ResumePoint | undefined {
    return this.#resume.get(mediaId)
  }

  setResume(mediaId: string, chapterId: string, pageNumber: number, offset = 0) {
    const cur = this.#resume.get(mediaId)
    if (cur && cur.chapterId === chapterId && cur.pageNumber === pageNumber && Math.abs(cur.offset - offset) < 0.01) return
    this.#resume = new Map(this.#resume).set(mediaId, { chapterId, pageNumber, offset, savedAt: Date.now() })
  }

  clearResume(mediaId: string, chapterId: string) {
    if (this.#resume.get(mediaId)?.chapterId !== chapterId) return
    const next = new Map(this.#resume)
    next.delete(mediaId)
    this.#resume = next
  }

  reset() {
    for (const c of this.#abortCtrls.values()) c.abort()
    this.#abortCtrls.clear()
    this.#chapterLoads.clear()
    this.#sourceRequests.clear()
    this.#sourceSignatures.clear()
    this.#rawChapters = new Map()
    this.#fetchedAt.clear()
    this.#lastUsed.clear()
    this.#cacheClock = 0
    this.#loading = new Set()
    this.#errors = new Map()
    this.#resume = new Map()
    this.activeManga = null
    this.previewManga = null
    this.activeChapter = null
    this.migrationSession = null
    this.batchMigrationSearchSession = null
  }

  invalidateChapters(mediaId: string) {
    this.#fetchedAt.delete(mediaId)
  }

  invalidateAllChapters() {
    this.#fetchedAt.clear()
  }

  ingestEntry(entry: LibraryEntry) {
    // A source-scoped chapter inventory must not be replaced by the active
    // source snapshot returned by a generic metadata refresh.
    if (this.#sourceRequests.get(entry.id)?.length) return
    // libraryEntry intentionally omits chapters; only ingest when a caller has
    // supplied a chapter snapshot explicitly.
    if (!entry.chapters || this.#isFresh(entry.id)) return
    this.#setChapters(entry.id, applyProgress(entry.chapters.map((c, i) => mapChapter(c, entry.id, i)), entry.readingProgress))
    void this.#loadResumePoint(entry.id)
  }

  patchChapters(mediaId: string, updater: (chapters: Chapter[]) => Chapter[]) {
    const current = this.#rawChapters.get(mediaId)
    if (!current) return
    this.#rawChapters = new Map(this.#rawChapters).set(mediaId, updater(current))
    this.#touchChapterCache(mediaId)
    this.#pruneChapterCache()
  }

  reconcileDownloadsCompleted(doneIds: Set<string>) {
    if (doneIds.size === 0) return
    let next: Map<string, Chapter[]> | null = null
    for (const [mediaId, list] of this.#rawChapters) {
      if (!list.some(c => doneIds.has(c.id) && !c.downloaded)) continue
      const patched = list.map(c => {
        if (!doneIds.has(c.id) || c.downloaded) return c
        clearPageCache(c.id)
        return { ...c, downloaded: true }
      })
      next ??= new Map(this.#rawChapters)
      next.set(mediaId, patched)
      this.#fetchedAt.delete(mediaId)
    }
    if (next) this.#rawChapters = next
  }

  markChaptersDeleted(mediaId: string, chapterIds: string[]) {
    if (!chapterIds.length) return
    const ids = new Set(chapterIds)
    ids.forEach(clearPageCache)
    this.patchChapters(mediaId, list =>
      list.map(c => ids.has(c.id) ? { ...c, downloaded: false, pageCount: 0, pages: [] } : c))
    this.#fetchedAt.delete(mediaId)
  }

  openReaderForChapter(chapter: Chapter, manga?: Manga | null) {
    if (manga !== undefined) this.activeManga = manga
    if (!this.activeManga) return
    this.activeChapter = chapter
    goto(`/media/${encodeURIComponent(this.activeManga.id)}/${encodeURIComponent(chapter.id)}`)
  }

  prefsFor(mediaId: string): Partial<MangaPrefs> {
    return settingsState.settings.mangaPrefs?.[mediaId] ?? {}
  }

  getPref<K extends keyof MangaPrefs>(mediaId: string, key: K): MangaPrefs[K] {
    return (this.prefsFor(mediaId)[key] ?? DEFAULT_MANGA_PREFS[key]) as MangaPrefs[K]
  }

  setPref<K extends keyof MangaPrefs>(mediaId: string, key: K, value: MangaPrefs[K]) {
    updateSettings({ mangaPrefs: { ...settingsState.settings.mangaPrefs, [mediaId]: { ...this.prefsFor(mediaId), [key]: value } } })
  }

  async loadBookmarks() {
    this.bookmarks = await loadBookmarks()
  }

  setBookmarks(list: BookmarkEntry[]) {
    this.bookmarks = list
    void saveBookmarks(list).catch(console.error)
  }

  isBookmarked(mediaId: string, chapterId: string, pageNumber: number): boolean {
    return this.bookmarks.some(b => b.mangaId === mediaId && b.chapterId === chapterId && b.pageNumber === pageNumber)
  }

  addBookmark(entry: Omit<BookmarkEntry, 'savedAt'>) {
    this.setBookmarks([{ ...entry, savedAt: Date.now() }, ...this.bookmarks])
  }

  removeBookmarks(mediaId: string, chapterId: string, pages: number[]) {
    this.setBookmarks(this.bookmarks.filter(b => !(b.mangaId === mediaId && b.chapterId === chapterId && pages.includes(b.pageNumber))))
  }
}

export function scanlatorPrefs(prefs: Partial<MangaPrefs>) {
  return {
    preferredScanlator: prefs.preferredScanlator ?? DEFAULT_MANGA_PREFS.preferredScanlator,
    scanlatorFilter:    prefs.scanlatorFilter    ?? DEFAULT_MANGA_PREFS.scanlatorFilter,
    scanlatorBlacklist: prefs.scanlatorBlacklist ?? DEFAULT_MANGA_PREFS.scanlatorBlacklist,
    scanlatorForce:     prefs.scanlatorForce     ?? DEFAULT_MANGA_PREFS.scanlatorForce,
  }
}

export const seriesState = new SeriesStore()

type SeriesRef = Pick<Manga, 'id' | 'extensionId' | 'sourceEntryId' | 'extensionRemovedAt'> & { inLibrary?: boolean }

// Load fast title metadata independently from the remote chapter inventory.
// Previews can render the title before a slow or protected source finishes syncing chapters.
export async function loadSeriesMetadata(m: SeriesRef, force = false): Promise<Manga> {
  const hasSelectedSource = !!(m.extensionId && m.sourceEntryId)
  const cacheIdentity = hasSelectedSource ? `${m.id}:source:${m.extensionId}:${m.sourceEntryId}` : m.id
  const key = CACHE_KEYS.MANGA(cacheIdentity)
  if (force) cache.clear(key)
  const cacheHit = !force && cache.ageOf(key) !== undefined
  const finishMeasurement = startPerformanceSpan("series.metadata")
  try {
    const manga = await cache.get(key, async () => {
      // Resolve the exact source variant first. A library row may point to another
      // language variant and must not override the source the user actually opened.
      let entry: LibraryEntry | null = hasSelectedSource
        ? await tsunagu.resolveMediaEntry(m.extensionId!, m.sourceEntryId!).catch(() => null)
        : await tsunagu.libraryEntry(m.id)
      if ((!entry || entry.id !== m.id) && hasSelectedSource) {
        entry = await tsunagu.libraryEntry(m.id)
      }
      if (!entry && hasSelectedSource && m.inLibrary !== true) {
        entry = await tsunagu.resolveMediaEntry(m.extensionId!, m.sourceEntryId!).catch(() => null)
      }
      if (!entry || entry.id !== m.id) throw new Error(`Media ${m.id} not found`)
      if (entry.extensionId) adoptLegacyKeys([[ `${entry.extensionId}:${entry.externalId}`, entry.id ]])
      if (force) seriesState.invalidateChapters(m.id)
      // A source route loads its own chapter inventory immediately below;
      // do not seed it with the active-source chapters returned by resolveMedia.
      if (!hasSelectedSource) seriesState.ingestEntry(entry)
      return mapEntryToManga(entry)
    }, SERIES_TTL_MS)
    finishMeasurement(cacheHit ? "cache_hit" : "success")
    return manga
  } catch (error) {
    finishMeasurement("error")
    throw error
  }
}

// Reader and full series-page callers keep the original contract: metadata and chapters are ready on return.
export async function loadSeries(m: SeriesRef, force = false): Promise<Manga> {
  const manga = await loadSeriesMetadata(m, force)
  // Metadata may be cached even after the chapter inventory becomes stale.
  await seriesState.loadChapters(m.id, false, m.extensionId && !m.extensionRemovedAt ? 'if-empty' : 'never')
  return manga
}
