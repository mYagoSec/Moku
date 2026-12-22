import { test } from "node:test";
import assert from "node:assert/strict";
import type { LibraryEntry } from "#lib/server-adapters/types.ts";
import { mapEntryToManga } from "#lib/core/manga.ts";

function entry(addedAt: string | null, bookmarkCount = 0, chaptersSyncedAt: string | null = null): LibraryEntry {
  return {
    id: "media-1",
    extensionId: null,
    extensionName: "Test source",
    externalId: "external-1",
    contentType: "MANGA",
    title: "Test title",
    thumbnailUrl: null,
    inLibrary: true,
    description: null,
    status: null,
    author: null,
    artist: null,
    extensionRemovedAt: null,
    addedAt,
    chaptersSyncedAt,
    unreadCount: 0,
    bookmarkCount,
    downloadCount: 0,
    readingProgress: [],
    folders: [],
  };
}

test("maps the library addedAt timestamp to milliseconds for date-added sorting", () => {
  const earlier = mapEntryToManga(entry("2026-12-21T10:00:00.000Z"));
  const later = mapEntryToManga(entry("2026-12-22T10:00:00.000Z"));

  assert.equal(earlier.addedAt, Date.parse("2026-12-21T10:00:00.000Z"));
  assert.equal(later.addedAt, Date.parse("2026-12-22T10:00:00.000Z"));
  assert.ok((later.addedAt ?? 0) > (earlier.addedAt ?? 0));
});

test("omits invalid or absent addedAt timestamps instead of sorting them as NaN", () => {
  assert.equal(mapEntryToManga(entry("not-a-date")).addedAt, undefined);
  assert.equal(mapEntryToManga(entry(null)).addedAt, undefined);
});


test("maps bookmarked chapter count for the library bookmarked filter", () => {
  const manga = mapEntryToManga(entry("2026-12-22T10:00:00.000Z", 3));

  assert.equal(manga.bookmarkCount, 3);
});


test("defaults unrequested list genres and tags to empty arrays", () => {
  const manga = mapEntryToManga(entry("2026-12-22T10:00:00.000Z"));

  assert.deepEqual(manga.genre, []);
  assert.deepEqual(manga.tags, []);
});


test("maps the library row without fetching nested extension details", () => {
  const manga = mapEntryToManga(entry("2026-12-22T10:00:00.000Z"));

  assert.equal(manga.extensionId, undefined);
  assert.equal(manga.source, undefined);
});


test("maps list entries when long-form detail text was not requested", () => {
  const item = entry("2026-12-22T10:00:00.000Z");
  delete item.description;
  delete item.author;
  delete item.artist;

  const manga = mapEntryToManga(item);
  assert.equal(manga.description, undefined);
  assert.equal(manga.author, undefined);
  assert.equal(manga.artist, undefined);
});


test("maps the successful chapter-sync timestamp for latest-fetched sorting", () => {
  const syncedAt = "2026-12-22T10:30:00.000Z";
  const manga = mapEntryToManga(entry("2026-12-20T10:00:00.000Z", 0, syncedAt));

  assert.equal(manga.chaptersLastFetchedAt, syncedAt);
});
