import { test } from "node:test";
import assert from "node:assert/strict";
import { filterChaptersByStatus, hasActiveChapterStatusFilters } from "#lib/core/chapterFilters.ts";
import type { Chapter } from "#lib/types/index.ts";

const chapters: Chapter[] = [
  { id: "1", name: "1", chapterNumber: 1, sourceOrder: 1, read: true, downloaded: true, bookmarked: true, pageCount: 1, mangaId: "m" },
  { id: "2", name: "2", chapterNumber: 2, sourceOrder: 2, read: false, downloaded: true, bookmarked: false, pageCount: 1, mangaId: "m" },
  { id: "3", name: "3", chapterNumber: 3, sourceOrder: 3, read: false, downloaded: false, bookmarked: true, pageCount: 1, mangaId: "m" },
  { id: "4", name: "4", chapterNumber: 4, sourceOrder: 4, read: true, downloaded: false, bookmarked: false, pageCount: 1, mangaId: "m" },
];

test("returns every chapter when status filters are inactive", () => {
  assert.deepEqual(filterChaptersByStatus(chapters).map((chapter) => chapter.id), ["1", "2", "3", "4"]);
  assert.equal(hasActiveChapterStatusFilters({ read: "all", downloaded: "all", bookmarked: "all" }), false);
});
test("filters read and unread chapters", () => {
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "read", downloaded: "all", bookmarked: "all" }).map((chapter) => chapter.id), ["1", "4"]);
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "unread", downloaded: "all", bookmarked: "all" }).map((chapter) => chapter.id), ["2", "3"]);
});
test("filters downloaded and not-downloaded chapters", () => {
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "all", downloaded: "downloaded", bookmarked: "all" }).map((chapter) => chapter.id), ["1", "2"]);
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "all", downloaded: "notDownloaded", bookmarked: "all" }).map((chapter) => chapter.id), ["3", "4"]);
});
test("filters bookmarked and not-bookmarked chapters", () => {
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "all", downloaded: "all", bookmarked: "bookmarked" }).map((chapter) => chapter.id), ["1", "3"]);
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "all", downloaded: "all", bookmarked: "notBookmarked" }).map((chapter) => chapter.id), ["2", "4"]);
});
test("combines status filters using AND semantics", () => {
  assert.deepEqual(filterChaptersByStatus(chapters, { read: "unread", downloaded: "downloaded", bookmarked: "notBookmarked" }).map((chapter) => chapter.id), ["2"]);
  assert.equal(hasActiveChapterStatusFilters({ read: "unread", downloaded: "all", bookmarked: "all" }), true);
});
