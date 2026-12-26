<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { goto } from '$app/navigation'
  import { libraryState, loadLibrary } from '#lib/state/library.svelte.ts'
  import { homeState, homeHighlightsSettings, pinHomeHighlight, unpinHomeHighlight, updateHomeHighlights } from '#lib/state/home.svelte.ts'
  import { settingsState } from '#lib/state/settings.svelte.ts'
  import { tsunagu } from '#lib/server-adapters/tsunagu/index.ts'
  import { loadInstalledExtensions } from '#lib/state/installedExtensions.svelte.ts'
  import { runConcurrent, toBrowseManga, toSource } from '#lib/components/browse/lib/searchFilter.ts'
  import { filterSourcesByGlobalLanguages, normalizeGlobalSourceLanguageSettings, orderSourcesByGlobalLanguage } from '#lib/components/browse/lib/sourceParticipation.ts'
  import { buildHomeHighlightItems, dedupeHomePopularItems } from '#lib/core/homeHighlights.ts'
  import { readHomePopularSnapshot, writeHomePopularSnapshot, shouldReplaceHomePopularSnapshot } from '#lib/core/homePopularCache.ts'
  import { seriesState, seriesHref, scanlatorPrefs, loadSeriesMetadata } from '#lib/state/series.svelte.ts'
  import { buildChapterList, pickResume, type ResumeTarget } from '#lib/core/chapterList.ts'
  import { historyState } from '#lib/state/history.svelte.ts'
  import { resolveActivityFeedCover } from '#lib/components/home/activityFeedCover.ts'
  import type { ReadSession } from '#lib/types/history.ts'
  import HeroStage       from '#lib/components/home/HeroStage.svelte'
  import HomeHighlightsSettingsPanel from '#lib/components/home/HomeHighlightsSettings.svelte'
  import ActivityFeed    from '#lib/components/home/ActivityFeed.svelte'
  import ActivityHeatmap from '#lib/components/home/ActivityHeatmap.svelte'
  import ActivityDayDetail from '#lib/components/home/ActivityDayDetail.svelte'
  import ActivityMonthDetail from '#lib/components/home/ActivityMonthDetail.svelte'
  import StatsGrid       from '#lib/components/home/StatsGrid.svelte'
  import type { Manga, Chapter } from '#lib/types/index.ts'
  import { t } from '#lib/i18n/index.svelte.ts'

  let selectedActivityDate = $state<string | null>(null)
  let selectedActivityMonth = $state<string | null>(null)
  let settingsOpen = $state(false)
  let activeIdx = $state(0)
  let heroPaused = $state(false)
  let rotationCycle = $state(0)
  const selectedMonthChapterCount = $derived(selectedActivityMonth
    ? Object.entries(historyState.dailyReadCounts).reduce((sum, [date, count]) => sum + (date.startsWith(selectedActivityMonth + '-') ? count : 0), 0)
    : 0)

  interface HeroSlot {
    kind: 'continue' | 'pinned' | 'featured' | 'empty'
    entry?: ReadSession
    manga?: Manga
    slotIndex: number
  }

  onMount(() => {
    loadLibrary()
    historyState.refreshSoon()
    homeState.randomSeed = Math.floor(Math.random() * 0x7fffffff)
    const onFocus = () => historyState.refreshSoon()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  })

  const manga = $derived(libraryState.items)
  const libraryManga = $derived(manga.filter((item) => item.inLibrary))
  const homeConfig = $derived(homeHighlightsSettings())
  let homePopularItems = $state<Manga[]>([])

  // Popular is opt-in and source-scoped. Cached results render immediately;
  // refreshes are background-only and limited to three concurrent sources.
  $effect(() => {
    const enabled = homeConfig.enabledSources.includes('popularNow')
    const sourceIds = [...homeConfig.popularSourceIds]
    if (!enabled || sourceIds.length === 0) {
      homePopularItems = []
      return
    }

    const cached = readHomePopularSnapshot(sourceIds)
    homePopularItems = cached?.items ?? []
    if (cached && !cached.stale) return

    const controller = new AbortController()
    void (async () => {
      try {
        const extensions = await loadInstalledExtensions()
        if (controller.signal.aborted) return
        const languageSettings = normalizeGlobalSourceLanguageSettings(
          settingsState.settings.enabledExtensionLangs,
          settingsState.settings.extensionLanguageOrder,
        )
        const selected = new Set(sourceIds)
        const sources = orderSourcesByGlobalLanguage(
          filterSourcesByGlobalLanguages(
            extensions
              .filter((extension) => extension.contentType !== 'ANIME')
              .map(toSource)
              .filter((source) => selected.has(source.id)),
            languageSettings.enabledExtensionLangs,
          ),
          languageSettings.extensionLanguageOrder,
        )
        const resultsBySource = new Map<string, Manga[]>()
        let successfulSourceCount = 0
        await runConcurrent(sources, async (source) => {
          if (controller.signal.aborted) return
          try {
            const page = await tsunagu.popularManga(source.id, 1, controller.signal)
            if (controller.signal.aborted) return
            successfulSourceCount += 1
            resultsBySource.set(source.id, page.results.map((result) =>
              toBrowseManga(result, source.id, undefined, source.contentType)
            ))
          } catch {
            // A failed source does not discard successful responses from other selected sources.
          }
        }, controller.signal, 3)
        if (controller.signal.aborted || !shouldReplaceHomePopularSnapshot(successfulSourceCount)) return
        const items = dedupeHomePopularItems(sources.flatMap((source) => resultsBySource.get(source.id) ?? []))
        writeHomePopularSnapshot(sourceIds, items)
        homePopularItems = items
      } catch {
        // Keep the stale snapshot when the catalog or network is temporarily unavailable.
      }
    })()
    return () => controller.abort()
  })

  const folderHighlightItems = $derived(
    homeConfig.libraryFolderId
      ? libraryState.folderMembership[homeConfig.libraryFolderId] ?? []
      : libraryManga
  )

  const resolvedSlots = $derived.by((): HeroSlot[] => {
    const items = buildHomeHighlightItems({
      settings: homeConfig,
      libraryItems: manga,
      folderItems: folderHighlightItems,
      sessions: historyState.sessions,
      popularItems: homePopularItems,
      randomSeed: homeState.randomSeed,
    })
    if (items.length === 0) return [{ kind: 'empty' as const, slotIndex: 0 }]
    return items.map((item, slotIndex) => ({
      kind: item.kind,
      entry: item.entry ?? undefined,
      manga: item.manga,
      slotIndex,
    }))
  })

  $effect(() => {
    if (activeIdx >= resolvedSlots.length) activeIdx = Math.max(0, resolvedSlots.length - 1)
  })

  const activeSlot = $derived(resolvedSlots[activeIdx] ?? resolvedSlots[0])
  const heroManga = $derived(activeSlot?.manga ?? null)
  const heroEntry = $derived(activeSlot?.entry ?? null)
  const heroMangaId = $derived(heroManga?.id ?? null)
  const heroTitle = $derived(heroManga?.title ?? '')
  const heroIdentity = $derived(heroManga
    ? `${heroManga.id}:${heroManga.extensionId ?? ''}:${heroManga.sourceEntryId ?? ''}`
    : '')
  let heroDescriptionCache = $state<Record<string, string>>({})
  let heroDescriptionRequest = $state<string | null>(null)
  const heroDescription = $derived(
    heroManga?.description?.trim() || heroDescriptionCache[heroIdentity] || null
  )

  // Fetch missing synopsis metadata for the active highlight only. This is
  // asynchronous and serial: rotation never fans out metadata requests.
  $effect(() => {
    const activeManga = heroManga
    const identity = heroIdentity
    const hasCachedDescription = Object.prototype.hasOwnProperty.call(heroDescriptionCache, identity)
    const inFlight = heroDescriptionRequest
    if (!activeManga || activeManga.description?.trim() || hasCachedDescription || inFlight) return

    heroDescriptionRequest = identity
    void loadSeriesMetadata(activeManga)
      .then((metadata) => {
        heroDescriptionCache[identity] = metadata.description?.trim() ?? ''
      })
      .catch(() => {
        // Remember the miss so a source without descriptions is not retried on every rotation.
        heroDescriptionCache[identity] = ''
      })
      .finally(() => {
        if (heroDescriptionRequest === identity) heroDescriptionRequest = null
      })
  })
  const heroThumbSrc = $derived(
    resolveActivityFeedCover(
      heroEntry?.thumbnailUrl,
      heroManga?.thumbnailUrl,
      heroMangaId ? seriesState.prefsFor(heroMangaId).coverUrl : undefined,
    )
  )

  let heroThumb = $state('')
  $effect(() => {
    const path = heroThumbSrc
    if (!path) { heroThumb = ''; return }
    heroThumb = path
  })

  const heroUnread = $derived(heroManga?.unreadCount ?? 0)
  let heroChapters: Chapter[] = $state([])
  let heroAllChapters: Chapter[] = $state([])
  let loadingHeroChapters = $state(false)
  let heroResume: ResumeTarget | null = $state(null)
  let heroChaptersFor: string | null = null
  let shouldLoadHeroChapters = $state(true)

  $effect(() => {
    const id = heroMangaId
    const shouldLoad = shouldLoadHeroChapters
    if (id && shouldLoad) {
      untrack(() => { void loadHeroChapters(id) })
    } else {
      // Automatic rotation must not synchronize chapter inventories for every
      // highlighted title. Chapter loading is reserved for the initial item
      // and explicit user navigation between highlights.
      heroChaptersFor = null
      heroChapters = []
      heroAllChapters = []
      heroResume = null
      loadingHeroChapters = false
    }
  })

  async function loadHeroChapters(mangaId: string) {
    heroChaptersFor = mangaId
    loadingHeroChapters = true
    heroChapters = []
    heroAllChapters = []
    heroResume = null
    try {
      await seriesState.loadChapters(mangaId)
      if (heroChaptersFor !== mangaId) return
      const all = buildChapterList(seriesState.chaptersFor(mangaId), { ...scanlatorPrefs(seriesState.prefsFor(mangaId)), sortMode: 'source', sortDir: 'asc' })
      heroAllChapters = all
      const session = heroEntry ? { chapterId: heroEntry.endChapterId, pageNumber: heroEntry.endPage } : null
      heroResume = pickResume(all, seriesState.resumeFor(mangaId) ?? session)
      const startIdx = heroResume ? Math.max(0, all.indexOf(heroResume.chapter)) : 0
      heroChapters = all.slice(startIdx, startIdx + 5)
    } catch {
      heroChapters = []
      heroAllChapters = []
    } finally {
      if (heroChaptersFor === mangaId) loadingHeroChapters = false
    }
  }

  let resuming = $state(false)

  async function openChapter(chapter: Chapter) {
    if (!heroMangaId) return
    goto(`/media/${encodeURIComponent(heroMangaId)}/${encodeURIComponent(chapter.id)}`)
  }

  async function resumeActive() {
    if (heroResume) { openChapter(heroResume.chapter); return }
    if (heroEntry) {
      goto(`/media/${encodeURIComponent(heroEntry.mangaId)}/${encodeURIComponent(heroEntry.endChapterId)}`)
      return
    }
    viewSeries()
  }

  function viewSeries() {
    if (heroManga) { goto(seriesHref(heroManga)); return }
    if (heroMangaId) goto(seriesHref({ id: heroMangaId }))
  }

  function cycleNext() {
    if (resolvedSlots.length > 1) {
      shouldLoadHeroChapters = true
      activeIdx = (activeIdx + 1) % resolvedSlots.length
      rotationCycle += 1
    }
  }
  function cyclePrev() {
    if (resolvedSlots.length > 1) {
      shouldLoadHeroChapters = true
      activeIdx = (activeIdx - 1 + resolvedSlots.length) % resolvedSlots.length
      rotationCycle += 1
    }
  }
  function goToSlot(index: number) {
    if (index >= 0 && index < resolvedSlots.length) {
      shouldLoadHeroChapters = true
      activeIdx = index
      rotationCycle += 1
    }
  }
  function pinActiveHero() {
    if (heroMangaId && !pinHomeHighlight(heroMangaId)) settingsOpen = true
  }
  function unpinActiveHero() {
    if (heroMangaId) unpinHomeHighlight(heroMangaId)
  }

  $effect(() => {
    const interval = homeConfig.rotationIntervalSeconds
    if (interval <= 0 || resolvedSlots.length < 2 || heroPaused || settingsOpen) return
    rotationCycle += 1
    const timer = window.setInterval(() => {
      shouldLoadHeroChapters = false
      activeIdx = (activeIdx + 1) % Math.max(1, resolvedSlots.length)
      rotationCycle += 1
    }, interval * 1000)
    return () => window.clearInterval(timer)
  })

  function resumeEntry(entry: ReadSession) {
    goto(`/media/${encodeURIComponent(entry.mangaId)}/${encodeURIComponent(entry.endChapterId)}`)
  }
</script>

<div class="root">
  <div class="hero-shrink-guard">
    <HeroStage
      {resolvedSlots}
      bind:activeIdx
      {heroThumb}
      {heroTitle}
      {heroManga}
      heroDescription={heroDescription}
      ambienceEnabled={homeConfig.ambienceMode !== 'off'}
      rotationIntervalSeconds={homeConfig.rotationIntervalSeconds}
      rotationPaused={heroPaused || settingsOpen}
      {rotationCycle}
      {heroEntry}
      {heroResume}
      {heroMangaId}
      {heroChapters}
      {heroUnread}
      {loadingHeroChapters}
      {resuming}
      onresume={resumeActive}
      onviewseries={viewSeries}
      onopenchapter={openChapter}
      oncyclenext={cycleNext}
      oncycleprev={cyclePrev}
      ongotoslot={goToSlot}
      onopensettings={() => settingsOpen = true}
      onpin={pinActiveHero}
      onunpin={unpinActiveHero}
      canpin={!!heroManga?.inLibrary && !homeConfig.pinnedMediaIds.includes(heroMangaId ?? '') && homeConfig.pinnedMediaIds.length < 5}
      onviewall={viewSeries}
      onmouseenter={() => heroPaused = true}
      onmouseleave={() => heroPaused = false}
    />
  </div>

  <div class="scroll-body">
    <div class="home-grid">
      <div class="left-col">
        <ActivityFeed
          onresume={resumeEntry}
          onviewhistory={() => goto('/recent')}
          onopenlibrary={() => goto('/library')}
        />
        <div class="col-divider"></div>
        <div class="activity-panel">
          <ActivityHeatmap
            dailyReadCounts={historyState.dailyReadCounts}
            onselectdate={(date) => { selectedActivityMonth = null; selectedActivityDate = date }}
            onselectmonth={(month) => { selectedActivityDate = null; selectedActivityMonth = month }}
          />
        </div>
      </div>

      <div class="col-divider col-divider-v"></div>

      <div class="right-col">
        <StatsGrid stats={historyState.stats} library={libraryState.items} />
      </div>
    </div>
  </div>
</div>

{#if selectedActivityDate}
  <ActivityDayDetail
    date={selectedActivityDate}
    chapterCount={historyState.dailyReadCounts[selectedActivityDate] ?? 0}
    onclose={() => selectedActivityDate = null}
    onopenchapter={(mangaId, chapterId) => {
      selectedActivityDate = null
      goto(`/media/${encodeURIComponent(mangaId)}/${encodeURIComponent(chapterId)}`)
    }}
  />
{/if}

{#if selectedActivityMonth}
  <ActivityMonthDetail
    month={selectedActivityMonth}
    chapterCount={selectedMonthChapterCount}
    onclose={() => selectedActivityMonth = null}
    onopenchapter={(mangaId, chapterId) => {
      selectedActivityMonth = null
      goto(`/media/${encodeURIComponent(mangaId)}/${encodeURIComponent(chapterId)}`)
    }}
  />
{/if}

{#if settingsOpen}
  <HomeHighlightsSettingsPanel
    config={homeConfig}
    libraryManga={libraryManga}
    folders={libraryState.folders}
    onclose={() => settingsOpen = false}
    onsave={(next) => { updateHomeHighlights(next); settingsOpen = false; }}
  />
{/if}

<style>
  .root {
    display: flex; flex-direction: column;
    height: 100%; overflow: hidden;
    --home-zoom-compensation: max(1, var(--ui-zoom-factor, 1));
    animation: fadeIn 0.4s ease both;
  }
  .hero-shrink-guard { flex: 0 0 auto; min-height: 0; }
  .scroll-body {
    flex: 1 1 auto; overflow-y: auto; overflow-x: hidden;
    min-height: 0; scrollbar-width: none; overscroll-behavior: contain;
  }
  .scroll-body::-webkit-scrollbar { display: none; }

  .home-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) 1px minmax(0, 1fr);
    align-items: stretch;
    border-top: 1px solid var(--border-dim); min-height: 100%;
  }
  .left-col { display: flex; flex-direction: column; min-width: 0; min-height: min-content; }
  .left-col :global(.section) { border-top: none; }
  .right-col {
    padding: calc(var(--sp-4) / var(--home-zoom-compensation)) calc(var(--sp-5) / var(--home-zoom-compensation)) calc(var(--sp-5) / var(--home-zoom-compensation));
    min-width: 0; min-height: min-content; overflow: visible;
  }

  .col-divider { background: var(--border-dim); flex-shrink: 0; }
  .col-divider:not(.col-divider-v) { height: 1px; margin: 0 calc(var(--sp-4) / var(--home-zoom-compensation)); }
  .col-divider-v { background: var(--border-base); }

  .activity-panel {
    display: flex; flex-direction: column;
    gap: calc(var(--sp-2) / var(--home-zoom-compensation));
    padding: calc(var(--sp-4) / var(--home-zoom-compensation)) calc(var(--sp-4) / var(--home-zoom-compensation)) calc(var(--sp-5) / var(--home-zoom-compensation));
    flex: 0 0 auto; min-width: 0; width: 100%; height: auto; min-height: 0; max-height: none;
  }
  .panel-label {
    display: inline-flex; align-items: center; gap: calc(var(--sp-2) / var(--home-zoom-compensation));
    font-family: var(--font-ui); font-size: var(--text-2xs);
    color: var(--text-faint); letter-spacing: var(--tracking-wider); text-transform: uppercase;
  }

  @keyframes fadeIn { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: translateY(0) } }
</style>
