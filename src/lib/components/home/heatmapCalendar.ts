export interface HeatmapCell {
  dateStr: string
  count: number
  isToday: boolean
  isFuture: boolean
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Returns a complete Sunday-to-Saturday calendar year (normally 53 columns). */
export function buildHeatmapYearWeeks(
  year: number,
  dailyReadCounts: Record<string, number>,
  today = new Date(),
): HeatmapCell[][] {
  if (!Number.isInteger(year) || year < 1900 || year > 9999) throw new Error('Expected a valid calendar year')
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const todayKey = localDateKey(todayStart)
  const start = new Date(year, 0, 1)
  start.setDate(start.getDate() - start.getDay())
  const end = new Date(year, 11, 31)
  end.setDate(end.getDate() + (6 - end.getDay()))

  const weeks: HeatmapCell[][] = []
  for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    if (weeks.length === 0 || weeks[weeks.length - 1].length === 7) weeks.push([])
    const dateStr = localDateKey(cursor)
    weeks[weeks.length - 1].push({
      dateStr,
      count: Math.max(0, Number.isFinite(dailyReadCounts[dateStr]) ? dailyReadCounts[dateStr] : 0),
      isToday: dateStr === todayKey,
      isFuture: cursor > todayStart,
    })
  }
  return weeks
}

/** Keep years with history plus the current year available before its first session. */
export function listHeatmapYears(dailyReadCounts: Record<string, number>, currentYear = new Date().getFullYear()): number[] {
  const years = new Set<number>([currentYear])
  for (const [date, count] of Object.entries(dailyReadCounts)) {
    if (count <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    years.add(Number(date.slice(0, 4)))
  }
  return [...years].sort((a, b) => b - a)
}
