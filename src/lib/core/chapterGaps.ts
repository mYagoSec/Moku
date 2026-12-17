export interface ChapterNumberEntry {
  number: number | null;
  scanlator?: string | null;
}

/**
 * Returns the number of missing integer chapter numbers between the first and
 * last known numbered chapters. Returns null when the list is too sparse or
 * irregular to make a reliable inference. Decimal/special chapters are ignored
 * for gap detection, while duplicate releases from different scanlators count
 * as one available chapter number.
 */
export function countMissingChapterNumbers(
  chapters: readonly ChapterNumberEntry[],
): number | null {
  const numbered = new Set<number>();

  for (const chapter of chapters) {
    const value = chapter.number;
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) continue;

    // Tsunagu stores chapter numbers rounded to two decimal places. Apply the
    // same precision here to avoid floating-point noise creating fake gaps.
    const rounded = Math.round(value * 100) / 100;
    if (rounded > 0) numbered.add(rounded);
  }

  const integers = [...numbered]
    .filter((value) => Math.abs(value - Math.round(value)) < 0.0001)
    .map(Math.round)
    .sort((a, b) => a - b);

  if (integers.length < 2) return null;

  let confirmedUnitStep = false;
  let missing = 0;

  for (let index = 1; index < integers.length; index++) {
    const difference = integers[index] - integers[index - 1];
    if (difference === 1) {
      confirmedUnitStep = true;
    } else if (difference > 1) {
      missing += difference - 1;
    }
  }

  if (missing === 0) return 0;
  return confirmedUnitStep ? missing : null;
}
