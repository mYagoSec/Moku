<script lang="ts">
  import { t, currentLocale } from '#lib/i18n/index.svelte.ts'
  import { formatReadTime } from '#lib/core/util.ts'
  import { tsunagu } from '#lib/server-adapters/tsunagu/index.ts'
  import type { ReadSession } from '#lib/types/history.ts'
  import Thumbnail from '#lib/components/shared/manga/Thumbnail.svelte'
  import { groupActivityDaySessions } from './activityDay'

  interface Props {
    date: string
    chapterCount: number
    onclose: () => void
    onopenchapter: (mangaId: string, chapterId: string) => void
  }

  let { date, chapterCount, onclose, onopenchapter }: Props = $props()
  let sessions = $state<ReadSession[]>([])
  let loading = $state(true)
  let failed = $state(false)
  let retryToken = $state(0)

  $effect(() => {
    const selectedDate = date
    void retryToken
    let current = true
    loading = true
    failed = false
    sessions = []
    tsunagu.readingSessionsForDay(selectedDate)
      .then(rows => { if (current) sessions = rows })
      .catch(() => { if (current) failed = true })
      .finally(() => { if (current) loading = false })
    return () => { current = false }
  })

  const works = $derived(groupActivityDaySessions(sessions))
  const detailChapterCount = $derived(works.reduce((sum, work) => sum + work.chaptersRead, 0))
  const unassignedCount = $derived(Math.max(0, chapterCount - detailChapterCount))
  const totalMinutes = $derived(Math.round(sessions.reduce((sum, session) => sum + session.durationMs, 0) / 60_000))
  const dateLabel = $derived(new Date(date + 'T00:00:00').toLocaleDateString(currentLocale(), { dateStyle: 'full' }))

  function timeLabel(value: number): string {
    return new Date(value).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })
  }
</script>

<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()} onkeydown={(e) => e.key === 'Escape' && onclose()}>
  <section class="dialog" role="dialog" aria-modal="true" aria-label={t('home.heatmap.dayDetailsTitle', { date: dateLabel })}>
    <header class="dialog-header">
      <div class="heading">
        <span class="eyebrow">{t('home.activity')}</span>
        <h2>{t('home.heatmap.dayDetailsTitle', { date: dateLabel })}</h2>
      </div>
      <button class="close" type="button" onclick={onclose} aria-label={t('common.close')}>×</button>
    </header>

    <div class="totals">
      <div class="total">
        <strong>{chapterCount}</strong>
        <span>{t('recent.history.chaptersRead', { count: chapterCount })}</span>
      </div>
      <div class="total">
        <strong>{works.length}</strong>
        <span>{t('home.heatmap.dayDetailsSeries', { count: works.length })}</span>
      </div>
      {#if totalMinutes > 0}
        <div class="total">
          <strong>{formatReadTime(totalMinutes)}</strong>
          <span>{t('recent.history.statReadTime')}</span>
        </div>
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
      {:else if works.length === 0}
        <div class="message">{chapterCount > 0
          ? t('home.heatmap.dayDetailsLegacy', { count: chapterCount })
          : t('home.heatmap.dayDetailsEmpty')}</div>
      {:else}
        <div class="work-list">
          {#each works as work (work.mangaId)}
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
                        <small>{timeLabel(chapter.endedAt)}{chapter.endPage > 1 ? ` · p. ${chapter.endPage}` : ''}{chapter.durationMs > 0 ? ` · ${formatReadTime(Math.round(chapter.durationMs / 60_000))}` : ''}</small>
                      </button>
                    {:else}
                      <span class="chapter plain">
                        <span>{chapter.chapterName || t('home.hero.allChapters')}</span>
                        <small>{timeLabel(chapter.endedAt)}{chapter.durationMs > 0 ? ` · ${formatReadTime(Math.round(chapter.durationMs / 60_000))}` : ''}</small>
                      </span>
                    {/if}
                  {/each}
                </div>
                {#if work.durationMs > 0}
                  <span class="duration">{formatReadTime(Math.round(work.durationMs / 60_000))}</span>
                {/if}
              </div>
            </article>
          {/each}
        </div>
        {#if unassignedCount > 0}
          <p class="legacy-note">{t('home.heatmap.dayDetailsPartial', { count: unassignedCount })}</p>
        {/if}
      {/if}
    </div>

    <footer class="footer">
      <button class="done" type="button" onclick={onclose}>{t('common.close')}</button>
    </footer>
  </section>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: var(--z-modal); display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(0,0,0,.58); animation: fade-in .12s ease both; }
  .dialog { display: flex; flex-direction: column; width: min(700px, 94vw); max-height: min(760px, 88vh); overflow: hidden; border: 1px solid var(--border-base); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: 0 16px 56px rgba(0,0,0,.42); }
  .dialog-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 18px 20px 14px; border-bottom: 1px solid var(--border-dim); }
  .heading { min-width: 0; display: flex; flex-direction: column; gap: 5px; }
  .eyebrow { color: var(--text-faint); font: 600 10px var(--font-ui); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  h2 { margin: 0; color: var(--text-primary); font-size: var(--text-base); font-weight: var(--weight-medium); }
  .close { width: 30px; height: 30px; flex-shrink: 0; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); font-size: 21px; line-height: 1; cursor: pointer; }
  .close:hover { background: var(--bg-raised); color: var(--text-primary); }
  .totals { display: flex; flex-wrap: wrap; gap: 22px; padding: 14px 20px; background: var(--bg-raised); border-bottom: 1px solid var(--border-dim); }
  .total { display: flex; flex-direction: column; gap: 3px; min-width: 74px; }
  .total strong { color: var(--text-primary); font: 600 var(--text-lg) var(--font-ui); }
  .total span { color: var(--text-faint); font-size: var(--text-2xs); }
  .content { min-height: 120px; overflow-y: auto; padding: 14px 20px; }
  .message { min-height: 120px; display: flex; align-items: center; justify-content: center; text-align: center; color: var(--text-muted); font-size: var(--text-sm); }
  .message.error { flex-direction: column; gap: 12px; }
  .retry, .done { border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-primary); padding: 7px 12px; font-size: var(--text-xs); cursor: pointer; }
  .retry:hover, .done:hover { border-color: var(--border-strong); }
  .work-list { display: flex; flex-direction: column; gap: 10px; }
  .work { display: flex; align-items: flex-start; gap: 12px; min-width: 0; padding: 10px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); }
  :global(.activity-cover) { width: 42px; height: 58px; flex: 0 0 42px; object-fit: cover; border-radius: var(--radius-sm); }
  .work-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
  .work-title-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
  .work-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-primary); font-size: var(--text-sm); font-weight: var(--weight-medium); }
  .work-count { flex-shrink: 0; color: var(--text-faint); font-size: var(--text-2xs); }
  .chapter-list { display: flex; flex-wrap: wrap; gap: 5px; }
  .chapter { max-width: 100%; display: inline-flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 6px 8px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); font-size: var(--text-2xs); text-align: left; cursor: pointer; }
  .chapter:hover { border-color: var(--accent-dim); color: var(--text-primary); }
  .chapter span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chapter small { color: var(--text-faint); font-size: 9px; }
  .chapter.plain { cursor: default; }
  .chapter.plain span { color: var(--text-secondary); }
  .work { gap: 11px; padding: 9px; }
  .work-list { gap: 8px; }
  .duration { color: var(--text-faint); font-size: 10px; }
  .legacy-note { margin: 12px 0 0; color: var(--text-faint); font-size: var(--text-xs); line-height: 1.45; }
  .footer { display: flex; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid var(--border-dim); background: var(--bg-raised); }
  @keyframes fade-in { from { opacity: 0 } to { opacity: 1 } }
  @media (max-width: 480px) { .backdrop { padding: 8px; } .dialog { width: 100%; max-height: 92vh; } .dialog-header, .content { padding-left: 14px; padding-right: 14px; } .totals { padding-left: 14px; padding-right: 14px; gap: 14px; } }
</style>
