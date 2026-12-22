<script lang="ts">
  import { Play, ArrowRight, BookOpen, Clock } from 'phosphor-svelte'
  import { timeAgo } from '#lib/core/util.ts'
  import Thumbnail from '#lib/components/shared/manga/Thumbnail.svelte'
  import { historyState } from '#lib/state/history.svelte.ts'
  import { libraryState } from '#lib/state/library.svelte.ts'
  import { seriesState } from '#lib/state/series.svelte.ts'
  import { resolveActivityFeedCover } from '#lib/components/home/activityFeedCover.ts'
  import { firstUniqueMangaSessions } from '#lib/components/home/activityFeedEntries.ts'
  import { settingsState } from '#lib/state/settings.svelte.ts'
  import type { ReadSession } from '#lib/types/history.ts'
  import { t } from '#lib/i18n/index.svelte.ts'

  let {
    onresume,
    onviewhistory,
    onopenlibrary,
  }: {
    onresume:      (session: ReadSession) => void
    onviewhistory: () => void
    onopenlibrary: () => void
  } = $props()

  const entries = $derived(firstUniqueMangaSessions(historyState.sessions, 5))

  // History stores the cover as it looked when the session was recorded. Resolve
  // the live library cover/override so Recent Activity follows later cover changes.
  const rows = $derived(entries.map(entry => {
    const current = libraryState.items.find(m => m.id === entry.mangaId)
    return {
      entry,
      coverUrl: resolveActivityFeedCover(
        entry.thumbnailUrl,
        current?.thumbnailUrl,
        seriesState.prefsFor(entry.mangaId).coverUrl,
      ),
    }
  }))
</script>

<div class="section" class:compact={settingsState.settings.homeRecentActivityCompact ?? false}>
  <div class="section-header">
    <span class="section-title"><Clock size={10} weight="bold" /> {t('home.feed.title')}</span>
    {#if entries.length > 0}
      <button class="see-all" onclick={onviewhistory}>
        {t('home.feed.fullHistory')} <ArrowRight size={9} weight="bold" />
      </button>
    {/if}
  </div>

  <div class="list">
    {#if rows.length > 0}
      {#each rows as row (row.entry.id)}
        <button class="row" onclick={() => onresume(row.entry)}>
          <Thumbnail src={row.coverUrl} id={row.entry.mangaId} alt={row.entry.mangaTitle} class="row-thumb" contentType={row.entry.contentType} />
          <div class="row-info">
            <span class="row-title">{row.entry.mangaTitle}</span>
            <span class="row-sub">
              {row.entry.endChapterName}{row.entry.endPage > 1 ? t('home.feed.pageSuffix', { page: row.entry.endPage }) : ''}
            </span>
          </div>
          <span class="row-time" title={new Date(row.entry.endedAt).toLocaleString()}>{timeAgo(row.entry.endedAt)}</span>
          <span class="row-play"><Play size={10} weight="fill" /></span>
        </button>
      {/each}
    {:else}
      <div class="empty">
        <BookOpen size={18} weight="light" />
        <span class="empty-text">{t('home.feed.empty')}</span>
        <button class="empty-cta" onclick={onopenlibrary}>
          <BookOpen size={12} weight="light" /> {t('home.feed.startReading')}
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .section { border-top: 1px solid var(--border-dim); flex-shrink: 0; }

  .section-header {
    display: flex; align-items: center; justify-content: space-between;
    padding: calc(var(--sp-3) / var(--home-zoom-compensation, 1)) calc(var(--sp-4) / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1));
  }
  .section-title {
    display: inline-flex; align-items: center; gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1));
    font-family: var(--font-ui); font-size: var(--text-2xs);
    color: var(--text-faint); letter-spacing: var(--tracking-wider); text-transform: uppercase;
  }
  .see-all {
    display: flex; align-items: center; gap: 4px;
    font-family: var(--font-ui); font-size: var(--text-xs);
    letter-spacing: var(--tracking-wide); text-transform: uppercase;
    color: var(--text-faint); background: none; border: none; cursor: pointer; padding: 0;
    transition: color var(--t-base);
  }
  .see-all:hover { color: var(--accent-fg); }

  .list { display: flex; flex-direction: column; padding: 0 calc(var(--sp-3) / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1)); overflow: hidden; min-height: calc(188px / var(--home-zoom-compensation, 1)); }
  .section.compact .list { min-height: 0; }
  .section.compact .row { gap: calc(8px / var(--home-zoom-compensation, 1)); padding: calc(4px / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1)); }
  .section.compact :where(.row) :global(.row-thumb) { width: calc(25px / var(--home-zoom-compensation, 1)); height: calc(36px / var(--home-zoom-compensation, 1)); }
  .section.compact .row-info { flex-direction: row; align-items: baseline; gap: calc(8px / var(--home-zoom-compensation, 1)); }
  .section.compact .row-title { flex: 1 1 auto; min-width: 0; font-size: var(--text-sm); }
  .section.compact .row-sub { flex: 0 1 42%; max-width: 42%; font-size: var(--text-xs); text-align: right; }
  .section.compact .row-time { font-size: var(--text-xs); }
  @media (max-width: 640px) {
    .section.compact .row-info { flex-direction: column; align-items: flex-start; gap: 1px; }
    .section.compact .row-sub { max-width: 100%; text-align: left; }
  }

  .row {
    display: flex; align-items: center; gap: calc(var(--sp-3) / var(--home-zoom-compensation, 1));
    padding: calc(7px / var(--home-zoom-compensation, 1)) calc(var(--sp-2) / var(--home-zoom-compensation, 1)); border-radius: var(--radius-md);
    border: 1px solid transparent; background: none;
    text-align: left; cursor: pointer; width: 100%;
    transition: background var(--t-fast), border-color var(--t-fast);
  }
  .row:hover { background: var(--bg-raised); border-color: var(--border-dim); }
  .row:hover .row-play { opacity: 1; }

  :where(.row) :global(.row-thumb) {
    width: calc(33px / var(--home-zoom-compensation, 1)); height: calc(48px / var(--home-zoom-compensation, 1)); border-radius: var(--radius-sm);
    object-fit: cover; flex-shrink: 0; border: 1px solid var(--border-dim);
  }
  .row-info { flex: 1; display: flex; flex-direction: column; gap: calc(2px / var(--home-zoom-compensation, 1)); overflow: hidden; min-width: 0; }
  .row-title {
    font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-secondary);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .row-sub {
    font-family: var(--font-ui); font-size: var(--text-sm); color: var(--text-muted);
    letter-spacing: var(--tracking-wide); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .row-time {
    font-family: var(--font-ui); font-size: var(--text-sm);
    color: var(--text-faint); letter-spacing: var(--tracking-wide); flex-shrink: 0;
  }
  .row-play { color: var(--accent-fg); flex-shrink: 0; opacity: 0; transition: opacity var(--t-base); }

  .empty {
    flex: 1;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: calc(var(--sp-2) / var(--home-zoom-compensation, 1)); padding: calc(var(--sp-6) / var(--home-zoom-compensation, 1)) calc(var(--sp-4) / var(--home-zoom-compensation, 1));
    color: var(--text-faint);
  }
  .empty-text {
    font-family: var(--font-ui); font-size: var(--text-sm);
    letter-spacing: var(--tracking-wide);
  }
  .empty-cta {
    display: inline-flex; align-items: center; gap: 6px;
    font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide);
    padding: calc(6px / var(--home-zoom-compensation, 1)) calc(14px / var(--home-zoom-compensation, 1)); border-radius: var(--radius-full);
    background: var(--bg-raised); border: 1px solid var(--border-dim);
    color: var(--text-muted); cursor: pointer;
    transition: background var(--t-base), color var(--t-base), border-color var(--t-base);
  }
  .empty-cta:hover { color: var(--text-primary); border-color: var(--border-strong); }
</style>