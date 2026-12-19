import { test } from "node:test";
import assert from "node:assert/strict";
import { selectSeriesCacheEvictions } from "#lib/core/seriesCache.ts";

const entries = [
  { mediaId: "a", lastUsed: 1 },
  { mediaId: "b", lastUsed: 4 },
  { mediaId: "c", lastUsed: 2 },
  { mediaId: "d", lastUsed: 3 },
];

test("evicts only the least recently used entries above the cap", () => {
  assert.deepEqual(selectSeriesCacheEvictions(entries, 2), ["a", "c"]);
});

test("protects active, previewed and loading media from eviction", () => {
  assert.deepEqual(
    selectSeriesCacheEvictions(entries, 1, new Set(["a", "b", "d"])),
    ["c"],
  );
});

test("does not evict entries while the cache is within its cap", () => {
  assert.deepEqual(selectSeriesCacheEvictions(entries.slice(0, 2), 2), []);
});

test("allows temporary overflow when every entry is protected", () => {
  assert.deepEqual(
    selectSeriesCacheEvictions(entries, 1, new Set(entries.map(entry => entry.mediaId))),
    [],
  );
});

test("handles a zero cap and deterministic ties", () => {
  assert.deepEqual(
    selectSeriesCacheEvictions([
      { mediaId: "z", lastUsed: 1 },
      { mediaId: "a", lastUsed: 1 },
    ], 0),
    ["a", "z"],
  );
});
