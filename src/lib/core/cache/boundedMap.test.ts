import { test } from "node:test";
import assert from "node:assert/strict";
import { getLru, setLru } from "#lib/core/cache/boundedMap.ts";

test("refreshes recency when a cached value is read", () => {
  const map = new Map([["a", 1], ["b", 2], ["c", 3]]);
  assert.equal(getLru(map, "a"), 1);
  setLru(map, "d", 4, 3);
  assert.deepEqual([...map.keys()], ["c", "a", "d"]);
});

test("replaces a key without growing and evicts oldest entries", () => {
  const map = new Map([["a", 1], ["b", 2]]);
  setLru(map, "a", 3, 2);
  setLru(map, "c", 4, 2);
  assert.deepEqual([...map.entries()], [["a", 3], ["c", 4]]);
});

test("handles zero and invalid capacities safely", () => {
  const map = new Map([["a", 1]]);
  setLru(map, "b", 2, 0);
  setLru(map, "c", 3, Number.NaN);
  assert.deepEqual([...map.entries()], [["a", 1]]);
});

test("supports cache hits whose stored value is undefined", () => {
  const map = new Map<string, number | undefined>([["a", undefined], ["b", 2]]);
  assert.equal(getLru(map, "a"), undefined);
  assert.deepEqual([...map.keys()], ["b", "a"]);
});
