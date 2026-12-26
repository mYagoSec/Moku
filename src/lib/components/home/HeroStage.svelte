<script lang="ts">
  import { Play, ArrowRight, ArrowLeft, BookOpen, Clock, ListBullets, PushPin, X as XIcon, Gear } from 'phosphor-svelte'
  import { goto } from '$app/navigation'
  import { t, currentLocale } from '#lib/i18n/index.svelte.ts'
  import { timeAgo } from '#lib/core/util.ts'
  import { renderMarkdown, externalLinks } from '#lib/core/markdown.ts'
  import Thumbnail from '#lib/components/shared/manga/Thumbnail.svelte'
  import CoverAmbience from '#lib/components/shared/manga/CoverAmbience.svelte'
  import { serverImageUrl } from '#lib/core/net/serverFetch.ts'
  import { coverBustToken } from '#lib/core/cover/coverBust.svelte.ts'
  import { withCoverBust } from '#lib/core/cover/coverBustUrl.ts'
  import type { Manga } from '#lib/types/index.ts'
  import type { Chapter } from '#lib/types/index.ts'
  import type { ReadSession } from '#lib/types/history.ts'
  import type { ResumeTarget } from '#lib/core/chapterList.ts'

  interface HeroSlot {
    kind: 'continue' | 'pinned' | 'featured' | 'empty'
    entry?: ReadSession
    manga?: Manga
    slotIndex: number
  }

  let {
    resolvedSlots,
    activeIdx = $bindable(),
    heroThumb,
    heroTitle,
    heroManga,
    heroDescription,
    ambienceEnabled,
    rotationIntervalSeconds,
    rotationPaused,
    rotationCycle,
    heroEntry,
    heroResume,
    heroMangaId,
    heroChapters,
    heroUnread,
    loadingHeroChapters,
    resuming,
    onresume,
    onviewseries,
    onopenchapter,
    oncyclenext,
    oncycleprev,
    ongotoslot,
    onopensettings,
    onpin,
    onunpin,
    canpin,
    onviewall,
    onmouseenter,
    onmouseleave,
  }: {
    resolvedSlots:       HeroSlot[]
    activeIdx:           number
    heroThumb:           string
    heroTitle:           string
    heroManga:           Manga | null | undefined
    heroDescription: string | null
    ambienceEnabled: boolean
    rotationIntervalSeconds: number
    rotationPaused: boolean
    rotationCycle: number
    heroEntry:           ReadSession | null
    heroResume:          ResumeTarget | null
    heroMangaId:         string | null
    heroChapters:        Chapter[]
    heroUnread:          number
    loadingHeroChapters: boolean
    resuming:            boolean
    onresume:            () => void
    onviewseries:        () => void
    onopenchapter:       (ch: Chapter) => void
    oncyclenext:         () => void
    oncycleprev:         () => void
    ongotoslot:          (i: number) => void
    onopensettings:      () => void
    onpin:               () => void
    onunpin:             () => void
    canpin:              boolean
    onviewall:           () => void
    onmouseenter:        () => void
    onmouseleave:        () => void
  } = $props()

  const activeSlot  = $derived(resolvedSlots[activeIdx])
  const heroBackdropUrl = $derived(heroThumb
    ? withCoverBust(serverImageUrl(heroThumb), heroMangaId, coverBustToken(heroMangaId))
    : '')

  function fmtChapterDate(v: string | number | null | undefined): string {
    if (v == null || v === '') return ''
    const isEpoch = /^\d+$/.test(String(v))
    const d = isEpoch
      ? new Date(Number(v) > 1e10 ? Number(v) : Number(v) * 1000)
      : new Date(v as string)
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric' })
  }

  let descClipped = $state(false)

  function trackClip(node: HTMLElement) {
    const ro = new ResizeObserver(() => { descClipped = node.scrollHeight > node.clientHeight })
    ro.observe(node)
    return { destroy: () => ro.disconnect() }
  }
</script>

<div class="hero-stage" role="group" aria-label={t('home.settings.title')}
  onmouseenter={onmouseenter} onmouseleave={onmouseleave}
  onfocusin={onmouseenter} onfocusout={onmouseleave}>
  {#key heroBackdropUrl}
    {#if ambienceEnabled && heroBackdropUrl}
      <CoverAmbience src={heroBackdropUrl} mediaId={heroMangaId} />
    {:else}
      <div class="hero-backdrop hero-bd-empty" class:hero-ambience-off={!ambienceEnabled}></div>
    {/if}
  {/key}
  <div class="hero-scrim"></div>

  <button
    class="hero-cover-col"
    onclick={onviewseries}
    disabled={activeSlot?.kind === 'empty'}
    aria-label={heroTitle ? t('home.hero.viewTitle', { title: heroTitle }) : t('home.hero.noneSelected')}
  >
    {#if heroThumb}
      <Thumbnail src={heroThumb} id={heroMangaId ?? undefined} alt={heroTitle} class="hero-cover" contentType={heroManga?.contentType} />
      {#if heroEntry}
        <div class="cover-resume-hint"><BookOpen size={20} weight="light" /></div>
      {/if}
    {:else}
      <div class="hero-cover-empty"><BookOpen size={28} weight="light" /></div>
    {/if}
  </button>

  <div class="hero-details">
    {#if activeSlot?.kind === 'empty'}
      <p class="hero-empty-title">{t('home.hero.emptyTitle')}</p>
      <p class="hero-empty-sub">
        {activeSlot.slotIndex === 0
          ? t('home.hero.emptyFirstSlot')
          : t('home.hero.emptyOtherSlot')}
      </p>

    {:else}
      <div class="hero-tags">
        {#if activeSlot?.kind === 'continue'}
          <span class="hero-tag hero-tag-reading"><Play size={8} weight="fill" /> {heroManga?.contentType === 'ANIME' ? t('home.hero.watching') : t('home.hero.reading')}</span>
        {:else if activeSlot?.kind === 'pinned'}
          <span class="hero-tag hero-tag-pinned"><PushPin size={8} weight="fill" /> {t('home.hero.pinned')}</span>
        {:else}
          <span class="hero-tag hero-tag-featured">{t('home.hero.featured')}</span>
        {/if}
        {#if heroUnread > 0}
          <span class="hero-tag hero-tag-new">{t('home.hero.unread', { count: heroUnread })}</span>
        {/if}
        {#each (heroManga?.genre ?? []).slice(0, 3) as g}
          <button
            class="hero-tag hero-tag-genre"
            onclick={() => goto(`/browse?genre=${encodeURIComponent(g)}`)}
          >{g}</button>
        {/each}
      </div>

      <h2 class="hero-title">{heroTitle}</h2>
      {#if heroManga?.author}<p class="hero-author">{heroManga.author}</p>{/if}

      {#if heroEntry}
        <p class="hero-progress">
          <Clock size={10} weight="light" />
          {heroEntry.endChapterName}
          {#if heroEntry.endPage > 1}<span class="hero-prog-page">{t('home.hero.pageSuffix', { page: heroEntry.endPage })}</span>{/if}
          <span class="hero-prog-time">{timeAgo(heroEntry.endedAt)}</span>
        </p>
      {/if}

      {#if heroDescription}
        <div class="hero-desc md" class:clipped={descClipped} use:externalLinks use:trackClip>{@html renderMarkdown(heroDescription ?? '')}</div>
      {/if}

      <div class="hero-actions">
        {#if heroEntry}
          <button class="hero-cta" onclick={onresume} disabled={resuming}>
            <Play size={11} weight="fill" />{resuming ? t('common.loading') : t('home.hero.resume')}
          </button>
        {:else if heroManga}
          <button class="hero-cta" onclick={onviewseries}>
            <BookOpen size={11} weight="light" /> {t('home.hero.viewManga')}
          </button>
        {/if}
        {#if activeSlot?.kind === 'pinned'}
          <button class="hero-cta-ghost" onclick={onunpin}>
            <XIcon size={10} weight="bold" /> {t('home.hero.unpin')}
          </button>
        {:else if heroManga?.inLibrary}
          <button class="hero-cta-ghost" onclick={onpin}
            title={canpin ? t('home.hero.pin') : t('home.settings.pinLimitReached')}>
            <PushPin size={10} weight="light" /> {t('home.hero.pin')}
          </button>
        {/if}
      </div>
    {/if}

    <div class="hero-nav-row">
      <button class="hero-nav-btn" onclick={oncycleprev} aria-label={t('home.hero.previous')}>
        <ArrowLeft size={12} weight="bold" />
      </button>
      <div class="hero-dots">
        {#each resolvedSlots as slot, i}
          <button
            class="hero-dot"
            class:active={activeIdx === i}
            class:pinned={slot.kind === 'pinned'}
            onclick={() => ongotoslot(i)}
            aria-label={t('home.hero.slot', { slot: i + 1 })}
          ></button>
        {/each}
      </div>
      <button class="hero-nav-btn" onclick={oncyclenext} aria-label={t('common.next')}>
        <ArrowRight size={12} weight="bold" />
      </button>
      {#if rotationIntervalSeconds > 0 && resolvedSlots.length > 1}
        <div class="hero-rotation-track" aria-hidden="true">
          {#key rotationCycle}
            <span class="hero-rotation-fill" class:paused={rotationPaused}
              style={`--hero-rotation-duration:${rotationIntervalSeconds}s`}></span>
          {/key}
        </div>
      {/if}
      <span class="hero-counter">{resolvedSlots.length ? activeIdx + 1 : 0}/{resolvedSlots.length}</span>
      <button class="hero-settings-btn" type="button" onclick={onopensettings}
        aria-label={t('home.settings.title')} title={t('home.settings.title')}>
        <Gear size={13} weight="regular" />
      </button>
    </div>
  </div>

  <div class="hero-chapters">
    <div class="hero-chapters-header">
      <ListBullets size={11} weight="bold" /><span>{t('home.hero.upNext')}</span>
    </div>

    {#if activeSlot?.kind === 'empty'}
      <p class="hero-chapters-empty">{t('home.hero.noChaptersToShow')}</p>
    {:else if loadingHeroChapters}
      {#each Array(4) as _}
        <div class="chapter-row-sk">
          <div class="sk sk-num"></div>
          <div class="sk-info">
            <div class="sk sk-name"></div>
            <div class="sk sk-meta"></div>
          </div>
        </div>
      {/each}
    {:else if heroChapters.length === 0}
      <p class="hero-chapters-empty">{t('home.hero.noChaptersAvailable')}</p>
    {:else}
      {#each heroChapters as ch (ch.id)}
        {@const isCurrent = heroResume?.chapter.id === ch.id}
        <button
          class="chapter-row"
          class:chapter-row-current={isCurrent}
          class:chapter-row-read={ch.read && !isCurrent}
          onclick={() => onopenchapter(ch)}
        >
          <span class="ch-num">{ch.chapterNumber < 0 ? '–' : t('home.hero.chapterNumber', { number: ch.chapterNumber % 1 === 0 ? Math.floor(ch.chapterNumber) : ch.chapterNumber })}</span>
          <div class="ch-info">
            <span class="ch-name">{ch.name}</span>
            {#if isCurrent && (heroResume?.resumePage ?? 0) > 1}
              <span class="ch-meta">{t('home.hero.pageInProgress', { page: heroResume!.resumePage! })}</span>
            {:else if ch.read}
              <span class="ch-meta ch-read">{t('home.hero.read')}</span>
            {:else if fmtChapterDate(ch.uploadDate)}
              <span class="ch-meta">{fmtChapterDate(ch.uploadDate)}</span>
            {/if}
          </div>
          {#if isCurrent}<Play size={10} weight="fill" class="ch-play-icon" />{/if}
        </button>
      {/each}
      {#if heroManga}
        <button class="ch-view-all" onclick={onviewall}>
          {t('home.hero.allChapters')} <ArrowRight size={9} weight="bold" />
        </button>
      {/if}
    {/if}
  </div>
</div>

<style>
  .hero-stage {
    position: relative;
    display: flex;
    align-items: stretch;
    --hero-base-height: clamp(220px, min(374px, 42vh), 374px);
    height: calc(var(--hero-base-height) / var(--home-zoom-compensation, 1));
    overflow: hidden;
    background: var(--bg-raised);
    border-bottom: 1px solid var(--border-dim);
  }

  .hero-backdrop {
    position: absolute;
    inset: -14px;
    background-size: cover;
    background-position: center 25%;
    filter: blur(22px) saturate(2.4) brightness(0.4);
    transform: scale(1.07);
    pointer-events: none;
    z-index: 0;
    animation: backdropIn 0.5s ease both;
  }
  .hero-bd-empty { background: var(--bg-void); filter: none; }
  .hero-bd-empty.hero-ambience-off { display: none; }

  .hero-scrim {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    background: linear-gradient(110deg, rgba(0,0,0,0.0) 0%, rgba(0,0,0,0.6) 100%);
  }

  .hero-cover-col {
    position: relative;
    z-index: 2;
    flex: 0 0 auto;
    height: 100%;
    width: auto;
    aspect-ratio: 256 / 374;
    overflow: hidden;
    cursor: pointer;
    background: var(--bg-raised);
    padding: 0;
    border: none;
    border-right: 1px solid rgba(255,255,255,0.07);
  }
  .hero-cover-col:hover :global(.hero-cover) { filter: brightness(1.1) saturate(1.05); }
  .hero-cover-col:hover .cover-resume-hint { opacity: 1; }
  :where(.hero-cover-col) :global(.hero-cover) { width: 100%; height: 100%; object-fit: cover; display: block; transition: filter 0.22s ease; }
  .hero-cover-empty {
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    background: var(--bg-overlay); color: var(--text-faint);
  }
  .cover-resume-hint {
    position: absolute; inset: 0;
    display: flex; align-items: center; justify-content: center;
    color: #fff; background: rgba(0,0,0,0.38);
    opacity: 0; transition: opacity 0.18s ease; pointer-events: none;
  }

  .hero-details {
    position: relative; z-index: 2;
    flex: 1; min-width: 0;
    padding: calc(var(--sp-5) / var(--home-zoom-compensation, 1)) calc(var(--sp-5) / var(--home-zoom-compensation, 1)) calc(var(--sp-4) / var(--home-zoom-compensation, 1));
    display: flex; flex-direction: column; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1));
    overflow: hidden;
    border-right: 1px solid rgba(255,255,255,0.05);
  }

  .hero-tags { display: flex; flex-wrap: wrap; gap: calc(5px / var(--home-zoom-compensation, 1)); flex-shrink: 0; }
  .hero-tag {
    display: inline-flex; align-items: center; gap: calc(5px / var(--home-zoom-compensation, 1));
    font-family: var(--font-ui); font-size: 9px;
    letter-spacing: var(--tracking-wide); text-transform: uppercase;
    padding: calc(3px / var(--home-zoom-compensation, 1)) calc(8px / var(--home-zoom-compensation, 1)); border-radius: var(--radius-sm);
    background: rgba(255,255,255,0.1); color: rgba(255,255,255,0.6);
    border: 1px solid rgba(255,255,255,0.13);
  }
  .hero-tag-reading { background: var(--accent-muted); color: var(--accent-fg); border-color: var(--accent-dim); }
  .hero-tag-pinned  { background: rgba(168,132,232,0.18); color: #c4a8f0; border-color: rgba(168,132,232,0.28); }
  .hero-tag-featured { background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.55); border-color: rgba(255,255,255,0.12); }
  .hero-tag-new     { background: rgba(74,222,128,0.15); color: #86efac; border-color: rgba(74,222,128,0.25); }
  .hero-tag-genre   { cursor: pointer; transition: background 0.15s, color 0.15s; }
  .hero-tag-genre:hover { background: rgba(255,255,255,0.18); color: rgba(255,255,255,0.9); }

  .hero-title {
    font-size: var(--text-xl); font-weight: var(--weight-semibold);
    color: #fff; line-height: var(--leading-tight); margin: 0; flex-shrink: 0;
    display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    text-shadow: 0 2px 12px rgba(0,0,0,0.55); letter-spacing: -0.01em;
  }
  .hero-author {
    font-family: var(--font-ui); font-size: var(--text-xs);
    color: rgba(255,255,255,0.45); letter-spacing: var(--tracking-wide); flex-shrink: 0;
  }
  .hero-progress {
    display: flex; align-items: center; gap: calc(5px / var(--home-zoom-compensation, 1)); flex-shrink: 0;
    font-family: var(--font-ui); font-size: var(--text-xs);
    color: rgba(255,255,255,0.55); letter-spacing: var(--tracking-wide);
  }
  .hero-prog-page { color: rgba(255,255,255,0.35); }
  .hero-prog-time { margin-left: auto; color: rgba(255,255,255,0.3); }
  .hero-desc {
    font-size: var(--text-xs); color: rgba(255,255,255,0.38); line-height: 1.6;
    flex: 0 1 auto; min-height: 0; overflow: hidden;
  }
  .hero-desc.clipped { mask-image: linear-gradient(to bottom, #000 calc(100% - 1.6em), transparent); }
  .hero-empty-title { font-size: var(--text-base); font-weight: var(--weight-medium); color: rgba(255,255,255,0.48); flex-shrink: 0; }
  .hero-empty-sub {
    font-family: var(--font-ui); font-size: var(--text-xs);
    color: rgba(255,255,255,0.26); letter-spacing: var(--tracking-wide); line-height: var(--leading-snug);
  }

  .hero-actions { display: flex; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1)); flex-shrink: 0; flex-wrap: wrap; margin-top: calc(var(--sp-1) / var(--home-zoom-compensation, 1)); }
  .hero-cta {
    display: inline-flex; align-items: center; gap: calc(6px / var(--home-zoom-compensation, 1));
    font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide);
    padding: calc(7px / var(--home-zoom-compensation, 1)) calc(18px / var(--home-zoom-compensation, 1)); border-radius: var(--radius-md);
    background: var(--accent-muted); border: 1px solid var(--accent-dim); color: var(--accent-fg);
    cursor: pointer; transition: filter var(--t-base); white-space: nowrap;
  }
  .hero-cta:hover:not(:disabled) { filter: brightness(1.18); }
  .hero-cta:disabled { opacity: 0.5; cursor: default; }
  .hero-cta-ghost {
    display: inline-flex; align-items: center; gap: calc(6px / var(--home-zoom-compensation, 1));
    font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide);
    padding: calc(7px / var(--home-zoom-compensation, 1)) calc(14px / var(--home-zoom-compensation, 1)); border-radius: var(--radius-md);
    background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.11);
    color: rgba(255,255,255,0.48); cursor: pointer;
    transition: background var(--t-base), color var(--t-base); white-space: nowrap;
  }
  .hero-cta-ghost:hover { background: rgba(255,255,255,0.12); color: rgba(255,255,255,0.82); }

  .hero-nav-row {
    display: flex; align-items: center; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1));
    flex-shrink: 0; margin-top: auto; padding-top: calc(var(--sp-3) / var(--home-zoom-compensation, 1));
    border-top: 1px solid rgba(255,255,255,0.07);
  }
  .hero-nav-btn {
    display: flex; align-items: center; justify-content: center;
    width: calc(22px / var(--home-zoom-compensation, 1)); height: calc(22px / var(--home-zoom-compensation, 1)); border-radius: 50%;
    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.11);
    color: rgba(255,255,255,0.55); cursor: pointer; flex-shrink: 0;
    transition: background var(--t-base), color var(--t-base);
  }
  .hero-nav-btn:hover { background: rgba(255,255,255,0.18); color: #fff; }
  .hero-dots { display: flex; gap: calc(5px / var(--home-zoom-compensation, 1)); align-items: center; }
  .hero-dot {
    width: calc(5px / var(--home-zoom-compensation, 1)); height: calc(5px / var(--home-zoom-compensation, 1)); border-radius: 50%;
    background: rgba(255,255,255,0.2); border: none; cursor: pointer; padding: 0;
    transition: background var(--t-base), transform var(--t-base), width var(--t-base);
  }
  .hero-dot:hover { background: rgba(255,255,255,0.48); }
  .hero-dot.active { background: #fff; width: calc(14px / var(--home-zoom-compensation, 1)); border-radius: 3px; }
  .hero-dot.pinned { background: rgba(168,132,232,0.5); }
  .hero-dot.pinned.active { background: #c4a8f0; }
  .hero-rotation-track {
    flex: 1 1 42px; min-width: 24px; max-width: 58px; height: 2px;
    border-radius: 99px; overflow: hidden; background: rgba(255,255,255,0.16);
  }
  .hero-rotation-fill {
    display: block; width: 0; height: 100%; border-radius: inherit;
    background: rgba(255,255,255,0.72);
    animation: hero-rotation-progress var(--hero-rotation-duration) linear forwards;
  }
  .hero-rotation-fill.paused { animation-play-state: paused; }
  @keyframes hero-rotation-progress { to { width: 100%; } }

  .hero-counter {
    font-family: var(--font-ui); font-size: 10px;
    color: rgba(255,255,255,0.28); letter-spacing: var(--tracking-wide); margin-left: auto;
  }
  .hero-settings-btn {
    display: flex; align-items: center; justify-content: center;
    width: calc(24px / var(--home-zoom-compensation, 1));
    height: calc(24px / var(--home-zoom-compensation, 1));
    padding: 0; border-radius: var(--radius-sm);
    color: rgba(255,255,255,0.42); background: rgba(255,255,255,0.06);
    border: 1px solid rgba(255,255,255,0.08); cursor: pointer; flex-shrink: 0;
  }
  .hero-settings-btn:hover { color: #fff; background: rgba(255,255,255,0.14); }

  .hero-chapters {
    position: relative; z-index: 2;
    width: clamp(calc(180px / var(--home-zoom-compensation, 1)), min(30%, calc(232px / var(--home-zoom-compensation, 1))), calc(232px / var(--home-zoom-compensation, 1)));
    min-width: 0; flex: 0 1 auto;
    display: flex; flex-direction: column;
    padding: calc(var(--sp-4) / var(--home-zoom-compensation, 1)) calc(var(--sp-3) / var(--home-zoom-compensation, 1));
    gap: calc(1px / var(--home-zoom-compensation, 1)); overflow: hidden;
  }
  .hero-chapters-header {
    display: flex; align-items: center; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1));
    font-family: var(--font-ui); font-size: var(--text-2xs);
    color: rgba(255,255,255,0.35); letter-spacing: var(--tracking-wider); text-transform: uppercase;
    padding-bottom: calc(var(--sp-2) / var(--home-zoom-compensation, 1)); margin-bottom: calc(var(--sp-1) / var(--home-zoom-compensation, 1));
    border-bottom: 1px solid rgba(255,255,255,0.07); flex-shrink: 0;
  }
  .hero-chapters-empty {
    font-family: var(--font-ui); font-size: var(--text-xs);
    color: rgba(255,255,255,0.22); letter-spacing: var(--tracking-wide); padding: calc(var(--sp-3) / var(--home-zoom-compensation, 1)) 0;
  }

  .chapter-row {
    display: flex; align-items: center; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1)); width: 100%;
    padding: calc(7px / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1)); border-radius: var(--radius-sm);
    background: none; border: none; text-align: left; cursor: pointer;
    transition: background var(--t-fast);
  }
  .chapter-row:hover { background: rgba(255,255,255,0.07); }
  .chapter-row-current { background: rgba(255,255,255,0.1) !important; }

  .ch-num {
    font-family: var(--font-ui); font-size: var(--text-2xs);
    color: rgba(255,255,255,0.32); letter-spacing: var(--tracking-wide); flex-shrink: 0; min-width: calc(36px / var(--home-zoom-compensation, 1));
  }
  .chapter-row-current .ch-num { color: var(--accent-fg); }
  .ch-info { flex: 1; display: flex; flex-direction: column; gap: calc(2px / var(--home-zoom-compensation, 1)); overflow: hidden; min-width: 0; }
  .ch-name { font-size: var(--text-xs); color: rgba(255,255,255,0.72); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .chapter-row-read .ch-name { color: rgba(255,255,255,0.32); }
  .chapter-row-current .ch-name { color: #fff; font-weight: var(--weight-medium); }
  .ch-meta { font-family: var(--font-ui); font-size: 9px; color: rgba(255,255,255,0.26); letter-spacing: var(--tracking-wide); }
  .ch-read { color: rgba(255,255,255,0.18); }
  :where(.chapter-row) :global(.ch-play-icon) { color: var(--accent-fg); flex-shrink: 0; }

  .chapter-row-sk { display: flex; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1)); padding: calc(7px / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1)); align-items: center; }
  .sk-info { flex: 1; display: flex; flex-direction: column; gap: calc(4px / var(--home-zoom-compensation, 1)); }
  .sk { background: rgba(255,255,255,0.06); border-radius: var(--radius-sm); animation: pulse 1.6s ease-in-out infinite; }
  .sk-num { width: 32px; height: 10px; flex-shrink: 0; }
  .sk-name { height: 11px; width: 85%; }
  .sk-meta { height: 9px; width: 50%; }

  .ch-view-all {
    display: flex; align-items: center; gap: 4px; margin-top: auto;
    font-family: var(--font-ui); font-size: var(--text-2xs);
    color: rgba(255,255,255,0.28); letter-spacing: var(--tracking-wide);
    background: none; border: none; cursor: pointer;
    padding: calc(var(--sp-2) / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1)) 0; transition: color var(--t-base);
  }
  .ch-view-all:hover { color: var(--accent-fg); }

  @keyframes backdropIn { from { opacity: 0 } to { opacity: 1 } }
  @keyframes pulse { 0%, 100% { opacity: 0.4 } 50% { opacity: 0.7 } }
</style>
