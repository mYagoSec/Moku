<script lang="ts">
  import { t, currentLocale, type MessageKey } from '#lib/i18n/index.svelte.ts'
  import { settingsState } from '#lib/state/settings.svelte.ts'
  import { calculateHomeHeatmapLayout, homeZoomCompensation } from '#lib/components/home/homeZoom.ts'
  import { buildHeatmapMonthLabels } from '#lib/components/home/heatmapMonthLabels.ts'
  let {
    dailyReadCounts,
    onselectdate,
  }: {
    dailyReadCounts: Record<string, number>
    onselectdate?: (date: string) => void
  } = $props()

  const cap = $derived.by(() => {
    const days = Object.values(dailyReadCounts).filter(c => c > 0).sort((a, b) => a - b)
    return Math.max(4, days[Math.floor(0.95 * (days.length - 1))] ?? 0)
  })

  function intensity(count: number): 0 | 1 | 2 | 3 | 4 {
    if (count <= 0) return 0
    return Math.min(4, 1 + Math.floor(3 * Math.log(count) / Math.log(cap))) as 1 | 2 | 3 | 4
  }

  let tipEl: HTMLDivElement | null = null

  function showTip(e: MouseEvent | FocusEvent, cell: { dateStr: string; count: number }) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const label = cell.count === 0
      ? t('home.heatmap.tipNothing', { date: fmtDate(cell.dateStr) })
      : t('home.heatmap.tipCount', { count: cell.count, date: fmtDate(cell.dateStr) })
    if (!tipEl) {
      tipEl = document.createElement('div')
      tipEl.className = 'moku-heatmap-tip'
      document.body.appendChild(tipEl)
    }
    tipEl.textContent = label
    const zoom = parseFloat(document.documentElement.style.zoom) || 1
    tipEl.style.left = `${(rect.left + rect.width / 2) / zoom}px`
    tipEl.style.top  = `${(rect.top - 6) / zoom}px`
    tipEl.style.display = 'block'
  }

  function hideTip() {
    if (tipEl) tipEl.style.display = 'none'
  }

  $effect(() => () => { tipEl?.remove(); tipEl = null })

  function fmtDate(d: string): string {
    return new Date(d + 'T00:00:00').toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric' })
  }

  function localDateStr(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  let wrapEl: HTMLElement
  let wrapHeight = $state(130)
  let cellSize = $state(12)
  let numWeeks = $state(52)
  let cellGap = $state(1.5)
  let dayGutter = $state(26)
  let outerGap = $state(3)
  let heatmapPadding = $state(1)
  let monthHeight = $state(14)
  let legendHeight = $state(16)
  let legendPadding = $state(2)
  const zoomFactor = $derived(homeZoomCompensation(settingsState.settings.uiZoom ?? 1))

  function updateHeatmapLayout() {
    if (!wrapEl) return
    const rect = wrapEl.getBoundingClientRect()
    const layout = calculateHomeHeatmapLayout(rect.width, zoomFactor)
    wrapHeight = layout.height
    cellSize = layout.cellSize
    numWeeks = layout.columns
    cellGap = layout.cellGap
    dayGutter = layout.dayGutter
    outerGap = layout.outerGap
    heatmapPadding = layout.padding
    monthHeight = layout.monthHeight
    legendHeight = layout.legendHeight
    legendPadding = layout.legendPadding
  }

  $effect(() => {
    zoomFactor
    if (!wrapEl) return
    const obs = new ResizeObserver(updateHeatmapLayout)
    obs.observe(wrapEl)
    updateHeatmapLayout()
    return () => obs.disconnect()
  })

  const visibleWeeks = $derived((() => {
    const today    = new Date()
    today.setHours(0, 0, 0, 0)
    const todayStr = localDateStr(today)
    const endDow   = today.getDay()
    const weekEnd  = new Date(today)
    weekEnd.setDate(weekEnd.getDate() + (6 - endDow))

    const weeks: { dateStr: string; count: number; isToday: boolean; isFuture: boolean }[][] = []
    for (let wi = numWeeks - 1; wi >= 0; wi--) {
      const week: typeof weeks[0] = []
      for (let di = 0; di < 7; di++) {
        const d = new Date(weekEnd)
        d.setDate(d.getDate() - wi * 7 - (6 - di))
        const dateStr = localDateStr(d)
        week.push({ dateStr, count: dailyReadCounts[dateStr] ?? 0, isToday: dateStr === todayStr, isFuture: d > today })
      }
      weeks.push(week)
    }
    return weeks
  })())

  const monthLabels = $derived(buildHeatmapMonthLabels(
    visibleWeeks.map(week => week.map(cell => cell.dateStr)),
    currentLocale(),
  ))

  const DAY_LABELS: (MessageKey | null)[] = ['home.heatmap.daySun', null, 'home.heatmap.dayTue', null, 'home.heatmap.dayThu', null, 'home.heatmap.daySat']
</script>

<div class="heatmap-wrap" bind:this={wrapEl} style="height:{wrapHeight}px; --cell:{cellSize}px; --cols:{numWeeks}; --cell-gap:{cellGap}px; --day-gutter:{dayGutter}px; --outer-gap:{outerGap}px; --heatmap-padding:{heatmapPadding}px; --month-height:{monthHeight}px; --legend-height:{legendHeight}px; --legend-padding:{legendPadding}px; --home-zoom-compensation:{zoomFactor};">
  <div class="month-row">
    <div class="day-gutter"></div>
    <div class="month-cells">
      {#each monthLabels as lbl}
        <div
          class="month-label"
          style="grid-column: {lbl.colIndex + 1} / span {lbl.colSpan};"
        >{lbl.label}</div>
      {/each}
    </div>
  </div>

  <div class="grid-row">
    <div class="day-labels">
      {#each DAY_LABELS as d}
        <span class="day-label">{d ? t(d) : ''}</span>
      {/each}
    </div>
    <div class="cell-grid">
      {#each visibleWeeks as week}
        <div class="week-col">
          {#each week as cell}
            <button
              type="button"
              class="cell intensity-{intensity(cell.count)}"
              class:cell-today={cell.isToday}
              class:cell-future={cell.isFuture}
              disabled={cell.isFuture}
              onclick={() => onselectdate?.(cell.dateStr)}
              onmouseover={(e) => showTip(e, cell)}
              onmouseleave={hideTip}
              onfocus={(e) => showTip(e, cell)}
              onblur={hideTip}
              aria-label={t('home.heatmap.cellLabel', { count: cell.count, date: cell.dateStr })}
            ></button>
          {/each}
        </div>
      {/each}
    </div>
  </div>

  <div class="legend">
    <span class="legend-label">{t('home.heatmap.less')}</span>
    {#each [0, 1, 2, 3, 4] as lvl}
      <div class="legend-cell intensity-{lvl}"></div>
    {/each}
    <span class="legend-label">{t('home.heatmap.more')}</span>
  </div>
</div>


<style>
  .heatmap-wrap {
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: var(--outer-gap);
    width: 100%;
    flex: 0 0 auto;
    min-width: 0;
    min-height: 0;
    overflow: visible;
    box-sizing: border-box;
  }

  .month-row {
    display: flex;
    align-items: center;
    gap: var(--outer-gap);
    height: var(--month-height);
    flex-shrink: 0;
  }
  .day-gutter { width: var(--day-gutter); flex-shrink: 0; }
  .month-cells {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, var(--cell)));
    gap: var(--cell-gap);
    align-items: center;
    height: 100%;
    overflow: visible;
    min-width: 0;
  }
  .month-label {
    height: var(--month-height);
    line-height: var(--month-height);
    font-family: var(--font-ui);
    font-size: 10px;
    color: var(--text-faint);
    letter-spacing: 0;
    padding-left: var(--heatmap-padding);
    white-space: nowrap;
    overflow: hidden;
    min-width: 0;
  }

  .grid-row {
    display: flex;
    align-items: flex-start;
    gap: var(--outer-gap);
    flex-shrink: 0;
  }
  .day-labels {
    display: flex;
    flex-direction: column;
    gap: var(--cell-gap);
    flex-shrink: 0;
    width: var(--day-gutter);
  }
  .day-label {
    height: var(--cell);
    line-height: var(--cell);
    font-family: var(--font-ui);
    font-size: 9px;
    color: var(--text-faint);
    letter-spacing: 0;
    text-align: right;
  }

  .cell-grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, var(--cell)));
    gap: var(--cell-gap);
    overflow: visible;
    padding: var(--heatmap-padding);
    margin: calc(0px - var(--heatmap-padding));
  }
  .week-col { display: flex; flex-direction: column; gap: var(--cell-gap); }

  .cell {
    width: var(--cell);
    height: var(--cell);
    box-sizing: border-box;
    border-radius: 3px;
    border: none;
    padding: 0;
    cursor: pointer;
    transition: filter var(--t-fast), transform var(--t-fast);
  }
  .cell:hover:not(.cell-future) { filter: brightness(1.5); transform: scale(1.16); z-index: 1; position: relative; }

  .intensity-0 { background: var(--bg-subtle);     border: 1px solid var(--border-dim); }
  .intensity-1 { background: var(--accent-muted);  border: 1px solid var(--accent-dim); }
  .intensity-2 { background: var(--accent-dim);    border: 1px solid var(--accent);     opacity: 0.7; }
  .intensity-3 { background: var(--accent);        border: 1px solid var(--accent-bright); opacity: 0.85; }
  .intensity-4 { background: var(--accent-bright); border: 1px solid var(--accent-fg); }

  .cell-today  { outline: 1.5px solid var(--accent-fg); outline-offset: 1px; }
  .cell-future { opacity: 0.2; cursor: default; pointer-events: none; }

  .legend {
    display: flex;
    align-items: center;
    gap: var(--cell-gap);
    justify-content: flex-start;
    flex-shrink: 0;
    height: var(--legend-height);
    padding-top: var(--legend-padding);
    box-sizing: border-box;
    line-height: calc(var(--legend-height) - var(--legend-padding));
  }
  .legend-cell {
    display: block;
    width: calc(10px / var(--home-zoom-compensation, 1));
    height: calc(10px / var(--home-zoom-compensation, 1));
    border-radius: 2px;
    flex-shrink: 0;
  }
  .legend-label {
    flex: 0 0 auto;
    height: 100%;
    line-height: inherit;
    font-family: var(--font-ui);
    font-size: 10px;
    color: var(--text-faint);
    letter-spacing: var(--tracking-wide);
    white-space: nowrap;
  }

  :global(.moku-heatmap-tip) {
    position: fixed; transform: translate(-50%, -100%);
    background: var(--bg-overlay); border: 1px solid var(--border-base);
    border-radius: var(--radius-sm); padding: 4px 8px;
    font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-secondary);
    letter-spacing: var(--tracking-wide); white-space: nowrap; pointer-events: none;
    z-index: var(--z-popover); box-shadow: 0 4px 16px rgba(0,0,0,0.5);
    display: none;
  }
</style>
