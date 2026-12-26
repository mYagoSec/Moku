import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildHeatmapMonthLabels } from '#lib/components/home/heatmapMonthLabels.ts'

function week(start: string): string[] {
  const date = new Date(`${start}T12:00:00Z`)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date)
    day.setUTCDate(day.getUTCDate() + index)
    return day.toISOString().slice(0, 10)
  })
}

test('month labels span their week columns instead of being clipped to one cell', () => {
  const labels = buildHeatmapMonthLabels([
    week('2026-11-29'),
    week('2026-12-06'),
    week('2026-12-13'),
    week('2026-12-20'),
    week('2026-12-27'),
    week('2027-01-03'),
    week('2027-01-31'),
  ], 'en-US')

  assert.deepEqual(labels, [
    { label: 'Dec', colIndex: 0, colSpan: 4, monthKey: '2026-12' },
    { label: 'Jan', colIndex: 4, colSpan: 2, monthKey: '2027-01' },
    { label: 'Feb', colIndex: 6, colSpan: 1, monthKey: '2027-02' },
  ])
})

test('month labels keep localized abbreviations short and readable', () => {
  const labels = buildHeatmapMonthLabels([week('2026-03-01')], 'pt-BR')
  assert.deepEqual(labels, [
    { label: 'Mar', colIndex: 0, colSpan: 1, monthKey: '2026-03' },
  ])
})

test('empty and invalid weeks do not produce month labels', () => {
  assert.deepEqual(buildHeatmapMonthLabels([[], ['not-a-date']], 'en-US'), [])
})


test('can restrict labels to the selected calendar year', () => {
  const labels = buildHeatmapMonthLabels([week('2026-12-27'), week('2027-01-03')], 'en-US', 2027)
  assert.deepEqual(labels, [{ label: 'Jan', colIndex: 0, colSpan: 2, monthKey: '2027-01' }])
})
