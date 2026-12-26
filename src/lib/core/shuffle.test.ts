import { test } from "node:test";
import assert from "node:assert/strict";
import { shuffleCopy } from "#lib/core/shuffle.ts";

test("shuffleCopy returns a permutation without mutating the original list", () => {
  const input = [1, 2, 3, 4];
  const randomValues = [0, 0, 0];
  const shuffled = shuffleCopy(input, () => randomValues.shift() ?? 0);

  assert.deepEqual(input, [1, 2, 3, 4]);
  assert.deepEqual(shuffled, [2, 3, 4, 1]);
  assert.notEqual(shuffled, input);
});
