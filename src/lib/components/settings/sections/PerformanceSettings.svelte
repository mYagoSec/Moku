<script lang="ts">
  import { settingsState, updateSettings } from '#lib/state/settings.svelte.ts'
  import { cache } from '#lib/core/cache/queryCache.ts'
  import { buildPerformanceMetricsReport, clearPerformanceMetrics, getPerformanceMetricsSnapshot } from '#lib/core/performance/performanceMetrics.ts'
  import { ClipboardText, Check, WarningCircle } from 'phosphor-svelte'
  import { t } from '#lib/i18n/index.svelte.ts'

  interface PerfSnapshot {
    cacheEntries:  number
    cacheKeys:     string[]
    oldestEntryMs: number | null
    newestEntryMs: number | null
  }

  let perfSnapshot = $state<PerfSnapshot | null>(null)
  let activitySnapshot = $state(getPerformanceMetricsSnapshot())
  let clearing     = $state(false)
  let cleared      = $state(false)
  let exportState  = $state<'idle' | 'copied' | 'error'>('idle')

  function refreshActivityMetrics() {
    activitySnapshot = getPerformanceMetricsSnapshot()
    exportState = 'idle'
  }

  async function copyPerformanceReport() {
    exportState = 'idle'
    try {
      const snapshot = getPerformanceMetricsSnapshot(160, 80)
      await navigator.clipboard.writeText(buildPerformanceMetricsReport(snapshot))
      exportState = 'copied'
    } catch {
      exportState = 'error'
    }
  }

  function clearActivityMetrics() {
    clearPerformanceMetrics()
    refreshActivityMetrics()
  }

  function formatDuration(durationMs: number): string {
    return `${Math.round(durationMs)} ms`
  }

  function performanceStatusLabel(status: string): string {
    switch (status) {
      case 'success': return t('settings.performance.statusSuccess')
      case 'error': return t('settings.performance.statusError')
      case 'cancelled': return t('settings.performance.statusCancelled')
      case 'empty': return t('settings.performance.statusEmpty')
      case 'partial': return t('settings.performance.statusPartial')
      case 'cache_hit': return t('settings.performance.statusCacheHit')
      default: return status
    }
  }

  function refreshPerfMetrics() {
    let entries = 0, oldest: number | null = null, newest: number | null = null
    const foundKeys: string[] = []
    const checkKey = (k: string) => {
      const age = cache.ageOf(k)
      if (age !== undefined) {
        entries++
        foundKeys.push(k)
        const ts = Date.now() - age
        if (oldest === null || ts < oldest) oldest = ts
        if (newest === null || ts > newest) newest = ts
      }
    }
    ['library', 'sources', 'popular'].forEach(checkKey);
    ['Action','Romance','Fantasy','Comedy','Drama','Horror','Sci-Fi','Adventure','Thriller',
     'Isekai','Supernatural','Historical','Psychological','Sports','Mystery','Mecha',
     'Slice of Life','School Life','Martial Arts','Magic','Military'].forEach(g => checkKey(`genre:${g}`))
    perfSnapshot = { cacheEntries: entries, cacheKeys: foundKeys, oldestEntryMs: oldest, newestEntryMs: newest }
    refreshActivityMetrics()
  }

  function fmtAge(ts: number | null): string {
    if (ts === null) return '-'
    const secs = Math.floor((Date.now() - ts) / 1000)
    if (secs < 60) return t('settings.performance.ageSeconds', { count: secs })
    const mins = Math.floor(secs / 60)
    if (mins < 60) return t('settings.performance.ageMinutes', { count: mins })
    return t('settings.performance.ageHours', { count: Math.floor(mins / 60) })
  }

  function handleClearCache() {
    clearing = true
    caches.keys()
      .then(names => Promise.all(names.map(n => caches.delete(n))))
      .catch(() => {})
      .finally(() => {
        clearing = false
        cleared = true
        setTimeout(() => cleared = false, 2500)
        refreshPerfMetrics()
      })
  }

  $effect(() => { refreshPerfMetrics() })
</script>

<div class="s-panel">

  <div class="s-section">
    <p class="s-section-title">{t('settings.performance.renderLimitTitle')}</p>
    <div class="s-section-body">
      <div class="s-slider-row">
        <div class="s-row-info">
          <span class="s-label">{t('settings.performance.itemsPerPage')}</span>
          <span class="s-desc">{t('settings.performance.itemsPerPageDesc')}</span>
        </div>
        <div class="s-stepper">
          <button class="s-step-btn"
            onclick={() => updateSettings({ renderLimit: Math.max(12, (settingsState.settings.renderLimit ?? 48) - 12) })}
            disabled={(settingsState.settings.renderLimit ?? 48) <= 12}>−</button>
          <span class="s-step-val">{settingsState.settings.renderLimit ?? 48}</span>
          <button class="s-step-btn"
            onclick={() => updateSettings({ renderLimit: Math.min(200, (settingsState.settings.renderLimit ?? 48) + 12) })}
            disabled={(settingsState.settings.renderLimit ?? 48) >= 200}>+</button>
        </div>
      </div>
      <div class="s-presets">
        {#each [12, 24, 48, 96, 200] as v}
          <button class="s-preset" class:active={(settingsState.settings.renderLimit ?? 48) === v} onclick={() => updateSettings({ renderLimit: v })}>{v}</button>
        {/each}
      </div>
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.performance.renderingTitle')}</p>
    <div class="s-section-body">
      <label class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.performance.gpu')}</span><span class="s-desc">{t('settings.performance.gpuDesc')}</span></div>
        <button role="switch" aria-checked={settingsState.settings.gpuAcceleration} aria-label={t('settings.performance.gpu')}
          class="s-toggle" class:on={settingsState.settings.gpuAcceleration}
          onclick={() => updateSettings({ gpuAcceleration: !settingsState.settings.gpuAcceleration })}>
          <span class="s-toggle-thumb"></span>
        </button>
      </label>
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.performance.idleTitle')}</p>
    <div class="s-section-body">
      <label class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.performance.splashCards')}</span><span class="s-desc">{t('settings.performance.splashCardsDesc')}</span></div>
        <button role="switch" aria-checked={settingsState.settings.splashCards ?? true} aria-label={t('settings.performance.splashCards')}
          class="s-toggle" class:on={settingsState.settings.splashCards ?? true}
          onclick={() => updateSettings({ splashCards: !(settingsState.settings.splashCards ?? true) })}>
          <span class="s-toggle-thumb"></span>
        </button>
      </label>
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.performance.sessionCacheTitle')}</p>
    <div class="s-section-body">
      <div class="s-row">
        <div class="s-row-info">
          <span class="s-label">{t('settings.performance.cacheEntries')}</span>
          <span class="s-desc">{t('settings.performance.cacheEntriesDesc')}</span>
        </div>
        <div class="s-btn-row">
          <span class="s-step-val">{t('settings.performance.entryCount', { count: perfSnapshot?.cacheEntries ?? 0 })}</span>
          <button class="s-btn-icon" onclick={refreshPerfMetrics} title={t('common.refresh')}>↺</button>
        </div>
      </div>
      {#if perfSnapshot && perfSnapshot.cacheEntries > 0}
        <div class="s-row">
          <div class="s-row-info"><span class="s-label">{t('settings.performance.oldestEntry')}</span></div>
          <span class="s-step-val">{fmtAge(perfSnapshot.oldestEntryMs)}</span>
        </div>
        <div class="s-row">
          <div class="s-row-info"><span class="s-label">{t('settings.performance.newestEntry')}</span></div>
          <span class="s-step-val">{fmtAge(perfSnapshot.newestEntryMs)}</span>
        </div>
        <div class="s-row">
          <div class="s-row-info">
            <span class="s-label">{t('settings.performance.cachedKeys')}</span>
            <span class="s-desc">{perfSnapshot.cacheKeys.join(', ')}</span>
          </div>
        </div>
      {/if}
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.performance.measurementsTitle')}</p>
    <div class="s-section-body">
      <p class="s-desc metrics-local-note">{t('settings.performance.measurementsLocalOnly')}</p>
      <p class="s-desc metrics-local-note">{t('settings.performance.measurementOverlapNote')}</p>
      <div class="s-row">
        <div class="s-row-info">
          <span class="s-label">{t('settings.performance.requestStats')}</span>
          <span class="s-desc">{t('settings.performance.requestStatsDesc')}</span>
        </div>
        <div class="metrics-summary">
          <strong>{activitySnapshot.totalRequests}</strong>
          <small>{t('settings.performance.requestFailures', { count: activitySnapshot.failedRequests })}</small>
        </div>
      </div>

      {#if activitySnapshot.operations.length > 0}
        <div class="metrics-list">
          {#each activitySnapshot.operations as operation (operation.operation)}
            <div class="metrics-line">
              <span class="metrics-operation">{operation.operation}</span>
              <small>{t('settings.performance.requestMetric', {
                count: operation.count,
                average: Math.round(operation.averageDurationMs),
                max: Math.round(operation.maxDurationMs),
                failures: operation.failures
              })}</small>
            </div>
          {/each}
        </div>
      {/if}

      <div class="s-row">
        <div class="s-row-info">
          <span class="s-label">{t('settings.performance.recentMeasurements')}</span>
          <span class="s-desc">{t('settings.performance.recentMeasurementsDesc')}</span>
        </div>
        <div class="s-btn-row">
          <button class="s-btn-icon" onclick={refreshActivityMetrics} title={t('common.refresh')}>↺</button>
          <button class="s-btn" onclick={copyPerformanceReport} disabled={activitySnapshot.samples.length === 0 && activitySnapshot.totalRequests === 0 && activitySnapshot.readerInteractions.length === 0}>
            {#if exportState === 'copied'}<Check size={13} />{t('settings.performance.measurementsCopied')}
            {:else if exportState === 'error'}<WarningCircle size={13} />{t('settings.performance.measurementsCopyFailed')}
            {:else}<ClipboardText size={13} />{t('settings.performance.copyMeasurements')}{/if}
          </button>
          <button class="s-btn" onclick={clearActivityMetrics} disabled={activitySnapshot.samples.length === 0 && activitySnapshot.totalRequests === 0 && activitySnapshot.readerInteractions.length === 0}>{t('settings.performance.clearMeasurements')}</button>
        </div>
      </div>

      {#if activitySnapshot.samples.length > 0}
        <div class="metrics-list">
          {#each activitySnapshot.samples as sample (sample.id)}
            <div class="metrics-line">
              <span class="metrics-operation">{sample.name}</span>
              <small>{formatDuration(sample.durationMs)} · {t('settings.performance.measurementRequests', { count: sample.requestCount })} · {performanceStatusLabel(sample.status)}</small>
            </div>
          {/each}
        </div>
      {:else}
        <p class="s-desc metrics-empty">{t('settings.performance.noMeasurements')}</p>
      {/if}
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.performance.cacheTitle')}</p>
    <div class="s-section-body">
      <div class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.performance.imageCache')}</span><span class="s-desc">{t('settings.performance.imageCacheDesc')}</span></div>
        <button class="s-btn s-btn-danger" onclick={handleClearCache} disabled={clearing}>
          {cleared ? t('settings.performance.cleared') : clearing ? t('settings.performance.clearing') : t('common.clear')}
        </button>
      </div>
    </div>
  </div>

</div>

<style>
  .metrics-local-note { margin: 0 0 var(--sp-2); }
  .metrics-summary { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
  .metrics-summary strong { color: var(--text-primary); font-size: var(--text-md); font-variant-numeric: tabular-nums; }
  .metrics-summary small, .metrics-line small { color: var(--text-faint); font-size: var(--text-2xs); text-align: right; }
  .metrics-list { display: flex; flex-direction: column; gap: 3px; margin: 0 0 var(--sp-3); padding: var(--sp-2) var(--sp-3); border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); }
  .metrics-line { display: flex; align-items: baseline; justify-content: space-between; gap: var(--sp-3); min-width: 0; padding: 4px 0; }
  .metrics-line + .metrics-line { border-top: 1px solid var(--border-dim); }
  .metrics-operation { min-width: 0; overflow: hidden; color: var(--text-secondary); font-family: var(--font-mono, monospace); font-size: var(--text-2xs); text-overflow: ellipsis; white-space: nowrap; }
  .metrics-empty { margin: var(--sp-2) 0 0; }
</style>
