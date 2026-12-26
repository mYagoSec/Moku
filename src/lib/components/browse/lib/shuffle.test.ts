import { test } from "node:test";
import assert from "node:assert/strict";
import { reconcileShuffledOrder, shuffleItems } from "#lib/components/browse/lib/shuffle.ts";

test("shuffleItems changes order without losing or duplicating values", () => {
  const result = shuffleItems(["a", "b", "c", "d"], () => 0);
  assert.deepEqual(result, ["b", "c", "d", "a"]);
  assert.deepEqual([...result].sort(), ["a", "b", "c", "d"]);
});

test("reconcileShuffledOrder preserves the existing order and shuffles only newly loaded IDs", () => {
  assert.deepEqual(
    reconcileShuffledOrder(["b", "a", "b", "removed"], ["a", "b", "c", "d"], () => 0),
    ["b", "a", "d", "c"],
  );
});
