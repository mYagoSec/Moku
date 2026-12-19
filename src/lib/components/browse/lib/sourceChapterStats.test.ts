import { test } from "node:test";
import assert from "node:assert/strict";
import { findSourceChapterSyncTimestamp, findSyncedSourceChapterStats } from "#lib/components/browse/lib/sourceChapterStats.ts";

test("returns chapter statistics only for the exact searched source entry", () => {
  const stats = findSyncedSourceChapterStats([
    { extensionId: "extension-a", externalId: "same-entry", chapterCount: 120, chaptersSyncedAt: "2026-12-18T10:00:00Z" },
    { extensionId: "extension-b", externalId: "same-entry", chapterCount: 24, chaptersSyncedAt: "2026-12-19T10:00:00Z" },
  ], "extension-b", "same-entry");

  assert.deepEqual(stats, {
    chapterCount: 24,
    chaptersSyncedAt: "2026-12-19T10:00:00Z",
  });
});

test("does not treat an unsynced database count of zero as an authoritative result", () => {
  assert.equal(findSyncedSourceChapterStats([
    { extensionId: "extension-a", externalId: "entry", chapterCount: 0, chaptersSyncedAt: null },
  ], "extension-a", "entry"), null);
});

test("does not borrow counts from another extension or another source entry", () => {
  const sources = [
    { extensionId: "extension-a", externalId: "entry-a", chapterCount: 48, chaptersSyncedAt: "2026-12-19T10:00:00Z" },
  ];

  assert.equal(findSyncedSourceChapterStats(sources, "extension-b", "entry-a"), null);
  assert.equal(findSyncedSourceChapterStats(sources, "extension-a", "entry-b"), null);
});

test("normalizes negative chapter counts from old or malformed source rows", () => {
  assert.deepEqual(findSyncedSourceChapterStats([
    { extensionId: "extension-a", externalId: "entry", chapterCount: -4, chaptersSyncedAt: "2026-12-19T10:00:00Z" },
  ], "extension-a", "entry"), {
    chapterCount: 0,
    chaptersSyncedAt: "2026-12-19T10:00:00Z",
  });
});


test("distinguishes an explicitly unsynced source from missing source metadata", () => {
  const sources = [
    { extensionId: "extension-a", externalId: "unsynced", chapterCount: 0, chaptersSyncedAt: null },
    { extensionId: "extension-a", externalId: "synced", chapterCount: 0, chaptersSyncedAt: "2026-12-19T12:00:00Z" },
  ];

  assert.equal(findSourceChapterSyncTimestamp(sources, "extension-a", "unsynced"), null);
  assert.equal(findSourceChapterSyncTimestamp(sources, "extension-a", "synced"), "2026-12-19T12:00:00Z");
  assert.equal(findSourceChapterSyncTimestamp(sources, "extension-b", "unsynced"), undefined);
  assert.equal(findSourceChapterSyncTimestamp(undefined, "extension-a", "unsynced"), undefined);
});
