import type { Chapter } from "#lib/types/index.ts";
import type { ChapterBookmarkFilter, ChapterDownloadFilter, ChapterReadFilter } from "#lib/types/settings.ts";

export interface ChapterStatusFilters {
  read: ChapterReadFilter;
  downloaded: ChapterDownloadFilter;
  bookmarked: ChapterBookmarkFilter;
}

export const DEFAULT_CHAPTER_STATUS_FILTERS: ChapterStatusFilters = {
  read: "all",
  downloaded: "all",
  bookmarked: "all",
};

export function filterChaptersByStatus(
  chapters: Chapter[],
  filters: ChapterStatusFilters = DEFAULT_CHAPTER_STATUS_FILTERS,
): Chapter[] {
  return chapters.filter((chapter) => {
    if (filters.read === "read" && !chapter.read) return false;
    if (filters.read === "unread" && chapter.read) return false;
    if (filters.downloaded === "downloaded" && !chapter.downloaded) return false;
    if (filters.downloaded === "notDownloaded" && chapter.downloaded) return false;
    if (filters.bookmarked === "bookmarked" && !chapter.bookmarked) return false;
    if (filters.bookmarked === "notBookmarked" && chapter.bookmarked) return false;
    return true;
  });
}

export function hasActiveChapterStatusFilters(filters: ChapterStatusFilters): boolean {
  return filters.read !== "all" || filters.downloaded !== "all" || filters.bookmarked !== "all";
}
