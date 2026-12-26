import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildHeatmapYearWeeks, listHeatmapYears } from '#lib/components/home/heatmapCalendar.ts'

test('builds a complete calendar year with Sunday-first weeks and every day exactly once', () => {
  const weeks = buildHeatmapYearWeeks(2027, { '2027-01-01': 2, '2027-12-31': 4 }, new Date(2027, 5, 15))
  const dates = weeks.flat().map(day => day.dateStr)
  assert.equal(weeks.length, 53)
  assert.equal(weeks.every(week => week.length === 7), true)
  assert.equal(new Date(dates[0] + 'T12:00:00').getDay(), 0)
  assert.equal(dates.includes('2027-01-01'), true)
  assert.equal(dates.includes('2027-12-31'), true)
  assert.equal(new Set(dates).size, dates.length)
  assert.equal(weeks.flat().find(day => day.dateStr === '2027-01-01')?.count, 2)
  assert.equal(weeks.flat().find(day => day.dateStr === '2027-12-31')?.count, 4)
})

test('marks future days and today without dropping the following-year padding', () => {
  const weeks = buildHeatmapYearWeeks(2027, {}, new Date(2027, 0, 1))
  const days = weeks.flat()
  assert.equal(days.find(day => day.dateStr === '2027-01-01')?.isToday, true)
  assert.equal(days.find(day => day.dateStr === '2027-01-02')?.isFuture, true)
  assert.equal(days.some(day => day.dateStr === '2028-01-01'), true)
})

test('lists available reading years newest first and always includes the current year', () => {
  assert.deepEqual(listHeatmapYears({ '2024-12-30': 1, '2022-01-01': 3, invalid: 9 }, 2027), [2027, 2024, 2022])
})

test('rejects an invalid calendar year', () => {
  assert.throws(() => buildHeatmapYearWeeks(10, {}), /valid calendar year/)
})
