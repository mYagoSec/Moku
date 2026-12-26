import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HOME_POPULAR_CACHE_TTL_MS,
  clearHomePopularSnapshot,
  readHomePopularSnapshot,
  writeHomePopularSnapshot,
} from "#lib/core/homePopularCache.ts";
import type { Manga } from "#lib/types/manga.ts";

const item: Manga = { id: "m1", title: "Manga 1", thumbnailUrl: "", inLibrary: false };

test("Popular snapshot is reusable regardless of selected-source order", () => {
  clearHomePopularSnapshot();
  writeHomePopularSnapshot(["source-b", "source-a"], [item], 100);
  const snapshot = readHomePopularSnapshot(["source-a", "source-b"], 200);
  assert.deepEqual(snapshot?.items.map((entry) => entry.id), ["m1"]);
  assert.equal(snapshot?.stale, false);
});

test("Popular snapshot becomes stale after its TTL and can be replaced", () => {
  clearHomePopularSnapshot();
  writeHomePopularSnapshot(["source-a"], [item], 100);
  assert.equal(readHomePopularSnapshot(["source-a"], 100 + HOME_POPULAR_CACHE_TTL_MS - 1)?.stale, false);
  assert.equal(readHomePopularSnapshot(["source-a"], 100 + HOME_POPULAR_CACHE_TTL_MS)?.stale, true);
  writeHomePopularSnapshot(["source-a"], [], 500);
  assert.deepEqual(readHomePopularSnapshot(["source-a"], 501)?.items, []);
});

test("changing the selected source pool never returns a mismatched snapshot", () => {
  clearHomePopularSnapshot();
  writeHomePopularSnapshot(["source-a"], [item], 100);
  assert.equal(readHomePopularSnapshot(["source-b"], 101), null);
});

test("does not replace a stale Popular snapshot when every selected source fails", async () => {
  const { shouldReplaceHomePopularSnapshot } = await import("#lib/core/homePopularCache.ts");
  assert.equal(shouldReplaceHomePopularSnapshot(0), false);
  assert.equal(shouldReplaceHomePopularSnapshot(-1), false);
  assert.equal(shouldReplaceHomePopularSnapshot(1), true);
});
