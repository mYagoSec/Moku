import { test } from "node:test";
import assert from "node:assert/strict";
import { readLineAlignmentDelta } from "#lib/components/media/manga/lib/scrollHandler.ts";

test("aligns the selected page center with the reader progress line", () => {
  assert.equal(readLineAlignmentDelta(120, 600, 520), -100);
});

test("supports restoring an exact fractional position within the selected page", () => {
  assert.equal(readLineAlignmentDelta(120, 600, 520, 0.25), -250);
});

test("clamps an invalid page offset to the page boundaries", () => {
  assert.equal(readLineAlignmentDelta(120, 600, 520, 2), 200);
  assert.equal(readLineAlignmentDelta(120, 600, 520, -1), -400);
});

test("ignores invalid geometry instead of producing a non-finite scroll delta", () => {
  assert.equal(readLineAlignmentDelta(Number.NaN, 600, 520), 0);
  assert.equal(readLineAlignmentDelta(120, 0, 520), 0);
});
