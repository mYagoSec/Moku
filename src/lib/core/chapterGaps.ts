export interface ChapterNumberEntry {
  number: number | null | undefined;
  scanlator?: string | null;
}

export interface ChapterGapRange {
  after: number;
  before: number;
  missingCount: number;
  firstMissing: number;
  lastMissing: number;
}

export interface ChapterGapAnalysis {
  missingChapterCount: number | null;
  ranges: ChapterGapRange[];
}

export interface ChapterGapMarkerEntry extends ChapterNumberEntry {
  id: string;
}

export type ChapterGapSortDirection = "asc" | "desc";

export function normalizedIntegerChapterNumber(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  const rounded = Math.round(value * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) >= 0.0001) return null;
  return Math.round(rounded);
}

/**
 * Finds internal gaps in a source's chapter numbering.
 * Decimal/special chapters are ignored, duplicate scanlator releases count once,
 * and sparse sequences without a consecutive pair remain inconclusive.
 */
export function analyzeMissingChapterNumbers(
  chapters: readonly ChapterNumberEntry[],
): ChapterGapAnalysis {
  const integers = [...new Set(
    chapters
      .map((chapter) => normalizedIntegerChapterNumber(chapter.number))
      .filter((number): number is number => number !== null),
  )].sort((a, b) => a - b);

  if (integers.length < 2) return { missingChapterCount: null, ranges: [] };

  let confirmedUnitStep = false;
  const ranges: ChapterGapRange[] = [];

  for (let index = 1; index < integers.length; index++) {
    const after = integers[index - 1];
    const before = integers[index];
    const difference = before - after;

    if (difference === 1) {
      confirmedUnitStep = true;
    } else if (difference > 1) {
      const missingCount = difference - 1;
      ranges.push({
        after,
        before,
        missingCount,
        firstMissing: after + 1,
        lastMissing: before - 1,
      });
    }
  }

  const missingChapterCount = ranges.reduce((sum, range) => sum + range.missingCount, 0);
  if (missingChapterCount > 0 && !confirmedUnitStep) {
    return { missingChapterCount: null, ranges: [] };
  }

  return { missingChapterCount, ranges };
}

/** Backwards-compatible count API; the total is derived from the ranges. */
export function countMissingChapterNumbers(
  chapters: readonly ChapterNumberEntry[],
): number | null {
  return analyzeMissingChapterNumbers(chapters).missingChapterCount;
}

/**
 * Places markers at the first visible copy of the next boundary chapter.
 * Both boundaries must be visible, so filters cannot create misleading markers.
 */
export function mapChapterGapMarkers(
  chapters: readonly ChapterGapMarkerEntry[],
  ranges: readonly ChapterGapRange[],
  direction: ChapterGapSortDirection,
): Map<string, ChapterGapRange> {
  const firstVisibleIdByNumber = new Map<number, string>();

  for (const chapter of chapters) {
    const number = normalizedIntegerChapterNumber(chapter.number);
    if (number !== null && !firstVisibleIdByNumber.has(number)) {
      firstVisibleIdByNumber.set(number, chapter.id);
    }
  }

  const markers = new Map<string, ChapterGapRange>();
  for (const range of ranges) {
    const afterId = firstVisibleIdByNumber.get(range.after);
    const beforeId = firstVisibleIdByNumber.get(range.before);
    if (!afterId || !beforeId) continue;
    markers.set(direction === "asc" ? beforeId : afterId, range);
  }

  return markers;
}
