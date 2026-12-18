import { test } from "node:test";
import assert from "node:assert/strict";
import { remapMigrationBookmarks } from "#lib/components/extensions/lib/sourceMigrationBookmarks.ts";
import type { BookmarkEntry } from "#lib/types/history.ts";
import type { Chapter, LibraryEntry } from "#lib/server-adapters/types.ts";

const oldChapters: Pick<Chapter, "id" | "number">[] = [
  { id: "old-1", number: 1 },
  { id: "old-2", number: 2 },
];
const destination: Pick<LibraryEntry, "id" | "title" | "thumbnailUrl"> = {
  id: "media-1", title: "New title", thumbnailUrl: "new-cover",
};
const bookmarks: BookmarkEntry[] = [
  { mangaId: "media-1", mangaTitle: "Old title", thumbnailUrl: "old-cover", chapterId: "old-1", chapterName: "1", pageNumber: 3, savedAt: 10 },
  { mangaId: "media-1", mangaTitle: "Old title", thumbnailUrl: "old-cover", chapterId: "old-2", chapterName: "2", pageNumber: 5, savedAt: 20 },
  { mangaId: "another-media", mangaTitle: "Other", thumbnailUrl: "", chapterId: "other-1", chapterName: "1", pageNumber: 1, savedAt: 30 },
];

test("maps matching bookmarks and preserves unmatched bookmarks", () => {
  const plan = remapMigrationBookmarks(bookmarks, "media-1", oldChapters, [{ id: "new-1", number: 1 }], destination);
  assert.deepEqual(plan.result, { total: 2, moved: 1, remaining: 1 });
  assert.equal(plan.bookmarks[0].chapterId, "new-1");
  assert.equal(plan.bookmarks[0].mangaId, "media-1");
  assert.equal(plan.bookmarks[0].mangaTitle, "New title");
  assert.equal(plan.bookmarks[1].chapterId, "old-2");
  assert.equal(plan.bookmarks[1].mangaId, "media-1");
  assert.deepEqual(plan.bookmarks[2], bookmarks[2]);
});

test("a second attempt counts already remapped bookmarks instead of reporting them as remaining", () => {
  const first = remapMigrationBookmarks(bookmarks, "media-1", oldChapters, [{ id: "new-1", number: 1 }], destination);
  const second = remapMigrationBookmarks(
    first.bookmarks, "media-1", oldChapters,
    [{ id: "new-1", number: 1 }, { id: "new-2", number: 2 }],
    destination,
  );
  assert.deepEqual(second.result, { total: 2, moved: 2, remaining: 0 });
  assert.deepEqual(second.bookmarks.slice(0, 2).map(bookmark => bookmark.chapterId), ["new-1", "new-2"]);
});

test("does not drop bookmarks when old or new chapter numbers cannot be matched", () => {
  const plan = remapMigrationBookmarks(bookmarks, "media-1", [], [], destination);
  assert.deepEqual(plan.result, { total: 2, moved: 0, remaining: 2 });
  assert.deepEqual(plan.bookmarks, bookmarks);
});
