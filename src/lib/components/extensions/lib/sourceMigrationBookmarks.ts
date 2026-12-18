import type { BookmarkEntry } from "#lib/types/history.ts";
import type { Chapter, LibraryEntry } from "#lib/server-adapters/types.ts";

export interface BookmarkCarryoverResult {
  total: number;
  moved: number;
  remaining: number;
}

export interface BookmarkCarryoverPlan {
  bookmarks: BookmarkEntry[];
  result: BookmarkCarryoverResult;
}

function chapterNumberKey(value: number): number {
  return Math.round(value * 100);
}

/**
 * Maps old bookmark chapter numbers to the new source's chapter IDs.
 * A bookmark already pointing to a new chapter is counted as completed,
 * making a second attempt safe after a process restart.
 * Unmatched bookmarks stay attached to their previous chapter ID.
 */
export function remapMigrationBookmarks(
  bookmarks: readonly BookmarkEntry[],
  fromMediaId: string,
  oldChapters: ReadonlyArray<Pick<Chapter, "id" | "number">>,
  newChapters: ReadonlyArray<Pick<Chapter, "id" | "number">>,
  entry: Pick<LibraryEntry, "id" | "title" | "thumbnailUrl">,
): BookmarkCarryoverPlan {
  const sourceBookmarks = bookmarks.filter(bookmark => bookmark.mangaId === fromMediaId);
  if (sourceBookmarks.length === 0) {
    return { bookmarks: [...bookmarks], result: { total: 0, moved: 0, remaining: 0 } };
  }

  const newChapterIds = new Set(newChapters.map(chapter => chapter.id));
  const oldNumberById = new Map(oldChapters.map(chapter => [
    chapter.id,
    chapter.number === null ? -1 : chapter.number,
  ]));
  const newIdByNumber = new Map<number, string>();

  for (const chapter of newChapters) {
    const number = chapter.number === null ? -1 : chapter.number;
    if (number >= 0 && !newIdByNumber.has(chapterNumberKey(number))) {
      newIdByNumber.set(chapterNumberKey(number), chapter.id);
    }
  }

  let moved = 0;
  const next = bookmarks.map(bookmark => {
    if (bookmark.mangaId !== fromMediaId) return bookmark;

    // The current chapter ID is already part of the new source, which means a
    // previous carryover attempt already moved this bookmark successfully.
    if (newChapterIds.has(bookmark.chapterId)) {
      moved++;
      return {
        ...bookmark,
        mangaTitle: entry.title,
        thumbnailUrl: entry.thumbnailUrl ?? bookmark.thumbnailUrl,
      };
    }

    const oldNumber = oldNumberById.get(bookmark.chapterId) ?? -1;
    const newChapterId = oldNumber >= 0 ? newIdByNumber.get(chapterNumberKey(oldNumber)) : undefined;
    if (!newChapterId) return bookmark;

    moved++;
    return {
      ...bookmark,
      mangaId: entry.id,
      chapterId: newChapterId,
      mangaTitle: entry.title,
      thumbnailUrl: entry.thumbnailUrl ?? bookmark.thumbnailUrl,
    };
  });

  return {
    bookmarks: next,
    result: { total: sourceBookmarks.length, moved, remaining: sourceBookmarks.length - moved },
  };
}
