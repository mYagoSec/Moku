export interface HeatmapMonthLabel {
  label: string
  colIndex: number
  colSpan: number
  monthKey: string
}

function formatMonthAbbreviation(date: Date, locale: string): string {
  const formatted = new Intl.DateTimeFormat(locale, { month: 'short' })
    .format(date)
    .replace(/[.\s]/g, '')
  const chars = Array.from(formatted).slice(0, 3)
  if (!chars.length) return ''
  chars[0] = chars[0].toLocaleUpperCase(locale)
  return chars.join('')
}

/**
 * Places one readable month name over the weeks containing that month's first day.
 * Spans the remaining columns in that month so labels such as "Dec" are not clipped
 * to the width of a single day column.
 */
export function buildHeatmapMonthLabels(
  weeks: readonly (readonly string[])[],
  locale: string,
  year?: number,
): HeatmapMonthLabel[] {
  const starts: Array<Omit<HeatmapMonthLabel, 'colSpan'>> = []
  let previousMonth = ''

  weeks.forEach((week, colIndex) => {
    const dates = week
      .map(value => new Date(`${value}T00:00:00`))
      .filter(date => !Number.isNaN(date.getTime()))
    if (!dates.length) return

    // The first visible week may start partway through a month. Give it a label;
    // subsequent labels align with the week that contains day 1 of a new month.
    const firstOfMonth = dates.find(date => date.getDate() === 1)
    const labelDate = firstOfMonth ?? (colIndex === 0 ? dates.find(date => year === undefined || date.getFullYear() === year) ?? null : null)
    if (!labelDate || (year !== undefined && labelDate.getFullYear() !== year)) return

    const key = `${labelDate.getFullYear()}-${labelDate.getMonth()}`
    if (key === previousMonth) return
    previousMonth = key

    starts.push({
      label: formatMonthAbbreviation(labelDate, locale),
      colIndex,
      monthKey: `${labelDate.getFullYear()}-${String(labelDate.getMonth() + 1).padStart(2, '0')}`,
    })
  })

  return starts.map((entry, index) => ({
    ...entry,
    colSpan: Math.max(1, (starts[index + 1]?.colIndex ?? weeks.length) - entry.colIndex),
  }))
}
