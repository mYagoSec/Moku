import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldSyncRemoteChapterInventory } from "#lib/core/seriesChapterSync.ts";

test("opening a title reuses an existing local chapter inventory", () => {
  assert.equal(shouldSyncRemoteChapterInventory("if-empty", 24), false);
});

test("opening a new source title fetches chapters only when the local inventory is empty", () => {
  assert.equal(shouldSyncRemoteChapterInventory("if-empty", 0), true);
});

test("an explicit refresh or retry can force a remote source sync", () => {
  assert.equal(shouldSyncRemoteChapterInventory("force", 24), true);
  assert.equal(shouldSyncRemoteChapterInventory("force", 0), true);
});

test("routine local refreshes never contact the remote source", () => {
  assert.equal(shouldSyncRemoteChapterInventory("never", 24), false);
  assert.equal(shouldSyncRemoteChapterInventory("never", 0), false);
});
