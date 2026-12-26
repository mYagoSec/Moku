<script lang="ts">
  import { t, currentLocale } from '#lib/i18n/index.svelte.ts'
  import { formatReadTime } from '#lib/core/util.ts'
  import { tsunagu } from '#lib/server-adapters/tsunagu/index.ts'
  import type { ReadSession } from '#lib/types/history.ts'
  import Thumbnail from '#lib/components/shared/manga/Thumbnail.svelte'
  import { groupActivityMonthSessions } from './activityDay'

  interface Props {
    month: string
    chapterCount: number
    onclose: () => void
    onopenchapter: (mangaId: string, chapterId: string) => void
  }

  let { month, chapterCount, onclose, onopenchapter }: Props = $props()
  let sessions = $state<ReadSession[]>([])
  let loading = $state(true)
  let failed = $state(false)
  let retryToken = $state(0)

  $effect(() => {
    const selectedMonth = month
    void retryToken
    let current = true
    loading = true
    failed = false
    sessions = []
    tsunagu.readingSessionsForMonth(selectedMonth)
      .then(rows => { if (current) sessions = rows })
      .catch(() => { if (current) failed = true })
      .finally(() => { if (current) loading = false })
    return () => { current = false }
  })

  const days = $derived(groupActivityMonthSessions(sessions))
  const detailChapterCount = $derived(days.reduce((sum, day) => sum + day.chapterCount, 0))
  const workIds = $derived(new Set(days.flatMap(day => day.works.map(work => work.mangaId))))
  const totalMinutes = $derived(Math.round(sessions.reduce((sum, session) => sum + session.durationMs, 0) / 60_000))
  const monthLabel = $derived(new Date(`${month}-01T00:00:00`).toLocaleDateString(currentLocale(), { month: 'long', year: 'numeric' }))
  const unassignedCount = $derived(Math.max(0, chapterCount - detailChapterCount))

  function dateLabel(date: string): string {
    return new Date(date + 'T00:00:00').toLocaleDateString(currentLocale(), { weekday: 'long', month: 'short', day: 'numeric' })
  }

  function timeLabel(value: number): string {
    return new Date(value).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })
  }
</script>

<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()} onkeydown={(e) => e.key === 'Escape' && onclose()}>
  <section class="dialog" role="dialog" aria-modal="true" aria-label={monthLabel}>
    <header class="dialog-header">
      <div class="heading">
        <span class="eyebrow">{t('home.activity')}</span>
        <h2>{monthLabel}</h2>
      </div>
      <button class="close" type="button" onclick={onclose} aria-label={t('common.close')}>×</button>
    </header>

    <div class="totals">
      <div class="total"><strong>{chapterCount}</strong><span>{t('recent.history.chaptersRead', { count: chapterCount })}</span></div>
      <div class="total"><strong>{workIds.size}</strong><span>{t('home.heatmap.dayDetailsSeries', { count: workIds.size })}</span></div>
      <div class="total"><strong>{days.length}</strong><span>{t('recent.history.daysRead', { count: days.length })}</span></div>
      {#if totalMinutes > 0}
        <div class="total"><strong>{formatReadTime(totalMinutes)}</strong><span>{t('recent.history.statReadTime')}</span></div>
      {/if}
    </div>

    <div class="content">
      {#if loading}
        <div class="message">{t('common.loading')}</div>
      {:else if failed}
        <div class="message error">
          <span>{t('home.heatmap.dayDetailsLoadError')}</span>
          <button class="retry" type="button" onclick={() => retryToken++}>{t('common.retry')}</button>
        </div>
      {:else if days.length === 0}
        <div class="message">{chapterCount > 0
          ? t('home.heatmap.dayDetailsLegacy', { count: chapterCount })
          : t('home.heatmap.dayDetailsEmpty')}</div>
      {:else}
        <div class="day-list">
          {#each days as day (day.date)}
            <section class="day">
              <header class="day-heading">
                <h3>{dateLabel(day.date)}</h3>
                <span>{t('recent.history.chaptersRead', { count: day.chapterCount })}</span>
                {#if day.durationMs > 0}<small>{formatReadTime(Math.round(day.durationMs / 60_000))}</small>{/if}
              </header>
              <div class="work-list">
                {#each day.works as work (work.mangaId)}
                  <article class="work">
                    <Thumbnail src={work.thumbnailUrl} alt={work.mangaTitle} class="activity-cover" contentType={work.contentType} />
                    <div class="work-main">
                      <div class="work-title-row">
                        <strong class="work-title">{work.mangaTitle}</strong>
                        <span class="work-count">{t('home.heatmap.seriesChapters', { count: work.chaptersRead })}</span>
                      </div>
                      <div class="chapter-list">
                        {#each work.chapters as chapter (chapter.chapterId || chapter.chapterName)}
                          {#if chapter.chapterId}
                            <button class="chapter" type="button" onclick={() => onopenchapter(work.mangaId, chapter.chapterId)}>
                              <span>{chapter.chapterName || work.latestChapterName || t('home.hero.allChapters')}</span>
                              <small>{timeLabel(chapter.endedAt)}{chapter.endPage > 1 ? ` · p. ${chapter.endPage}` : ''}</small>
                            </button>
                          {:else}
                            <span class="chapter plain">
                              <span>{chapter.chapterName || t('home.hero.allChapters')}</span>
                              <small>{timeLabel(chapter.endedAt)}</small>
                            </span>
                          {/if}
                        {/each}
                      </div>
                    </div>
                  </article>
                {/each}
              </div>
            </section>
          {/each}
        </div>
        {#if unassignedCount > 0}
          <p class="legacy-note">{t('home.heatmap.dayDetailsPartial', { count: unassignedCount })}</p>
        {/if}
      {/if}
    </div>

    <footer class="footer"><button class="done" type="button" onclick={onclose}>{t('common.close')}</button></footer>
  </section>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: var(--z-modal); display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(0,0,0,.58); animation: fade-in .12s ease both; }
  .dialog { display: flex; flex-direction: column; width: min(760px, 94vw); max-height: min(780px, 90vh); overflow: hidden; border: 1px solid var(--border-base); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: 0 16px 56px rgba(0,0,0,.42); }
  .dialog-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 18px 20px 14px; border-bottom: 1px solid var(--border-dim); }
  .heading { min-width: 0; display: flex; flex-direction: column; gap: 5px; }
  .eyebrow { color: var(--text-faint); font: 600 10px var(--font-ui); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  h2 { margin: 0; color: var(--text-primary); font-size: var(--text-base); font-weight: var(--weight-medium); }
  .close { width: 30px; height: 30px; flex-shrink: 0; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); font-size: 21px; line-height: 1; cursor: pointer; }
  .totals { display: flex; flex-wrap: wrap; gap: 22px; padding: 14px 20px; background: var(--bg-raised); border-bottom: 1px solid var(--border-dim); }
  .total { display: flex; flex-direction: column; gap: 3px; min-width: 74px; }
  .total strong { color: var(--text-primary); font: 600 var(--text-lg) var(--font-ui); }
  .total span { color: var(--text-faint); font-size: var(--text-2xs); }
  .content { min-height: 150px; overflow-y: auto; padding: 14px 20px; }
  .message { min-height: 150px; display: flex; align-items: center; justify-content: center; text-align: center; color: var(--text-muted); font-size: var(--text-sm); }
  .message.error { flex-direction: column; gap: 12px; }
  .retry, .done { border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-primary); padding: 7px 12px; font-size: var(--text-xs); cursor: pointer; }
  .day-list { display: flex; flex-direction: column; gap: 18px; }
  .day { display: flex; flex-direction: column; gap: 9px; }
  .day-heading { display: flex; align-items: baseline; gap: 10px; padding: 0 2px; }
  .day-heading h3 { margin: 0; color: var(--text-primary); font-size: var(--text-sm); font-weight: var(--weight-medium); text-transform: capitalize; }
  .day-heading span, .day-heading small { color: var(--text-faint); font-size: var(--text-2xs); }
  .day-heading small { margin-left: auto; }
  .work-list { display: flex; flex-direction: column; gap: 8px; }
  .work { display: flex; align-items: flex-start; gap: 11px; min-width: 0; padding: 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); }
  :global(.activity-cover) { width: 42px; height: 58px; flex: 0 0 42px; object-fit: cover; border-radius: var(--radius-sm); }
  .work-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
  .work-title-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
  .work-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-primary); font-size: var(--text-sm); font-weight: var(--weight-medium); }
  .work-count { flex-shrink: 0; color: var(--text-faint); font-size: var(--text-2xs); }
  .chapter-list { display: flex; flex-wrap: wrap; gap: 5px; }
  .chapter { max-width: 100%; display: inline-flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 6px 8px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); font-size: var(--text-2xs); text-align: left; cursor: pointer; }
  .chapter:hover { border-color: var(--accent-dim); color: var(--text-primary); }
  .chapter span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chapter small { color: var(--text-faint); font-size: 9px; }
  .chapter.plain { cursor: default; }
  .legacy-note { margin: 12px 0 0; color: var(--text-faint); font-size: var(--text-xs); line-height: 1.45; }
  .footer { display: flex; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid var(--border-dim); background: var(--bg-raised); }
  @keyframes fade-in { from { opacity: 0 } to { opacity: 1 } }
  @media (max-width: 480px) { .backdrop { padding: 8px; } .dialog { width: 100%; max-height: 92vh; } .dialog-header, .content { padding-left: 14px; padding-right: 14px; } .totals { padding-left: 14px; padding-right: 14px; gap: 14px; } }
</style>
