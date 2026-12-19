import type { Chapter, ReadingProgress } from "#lib/server-adapters/types.ts";

/**
 * Projects the per-chapter DataLoader field into the existing progress list
 * shape used by the reader. Preserves chapter order and ignores chapters
 * without reading history.
 */
export function readingProgressFromChapters(
  chapters: readonly Pick<Chapter, "readingProgress">[],
): ReadingProgress[] {
  const progress: ReadingProgress[] = [];
  for (const chapter of chapters) {
    if (chapter.readingProgress) progress.push(chapter.readingProgress);
  }
  return progress;
}
