import { test } from "node:test";
import assert from "node:assert/strict";
import { countMissingChapterNumbers } from "#lib/core/chapterGaps.ts";

const chapters = (...numbers: number[]) => numbers.map((number) => ({ number }));

test("reports no gaps for a continuous integer sequence", () => {
  assert.equal(countMissingChapterNumbers(chapters(1, 2, 3, 4, 5)), 0);
});

test("counts every missing integer between known chapters", () => {
  assert.equal(countMissingChapterNumbers(chapters(1, 2, 5, 6)), 2);
});

test("combines releases from different scanlators without counting duplicates", () => {
  const inventory = [
    { number: 1, scanlator: "A" },
    { number: 2, scanlator: "A" },
    { number: 2, scanlator: "B" },
    { number: 3, scanlator: "B" },
    { number: 4, scanlator: "B" },
  ];
  assert.equal(countMissingChapterNumbers(inventory), 0);
});

test("reports a gap omitted by every scanlator", () => {
  const inventory = [
    { number: 1, scanlator: "A" },
    { number: 2, scanlator: "A" },
    { number: 4, scanlator: "A" },
    { number: 1, scanlator: "B" },
    { number: 2, scanlator: "B" },
    { number: 4, scanlator: "B" },
  ];
  assert.equal(countMissingChapterNumbers(inventory), 1);
});

test("ignores decimal specials while checking integer chapters", () => {
  assert.equal(countMissingChapterNumbers(chapters(1, 2, 2.5, 3, 4, 4.5)), 0);
  assert.equal(countMissingChapterNumbers(chapters(1, 2, 2.5, 5)), 2);
});

test("returns unknown for sparse sequences without evidence of unit numbering", () => {
  assert.equal(countMissingChapterNumbers(chapters(1, 3, 5, 7)), null);
});

test("ignores non-positive, non-finite and unnumbered entries", () => {
  assert.equal(countMissingChapterNumbers([
    { number: null },
    { number: 0 },
    { number: -1 },
    { number: Number.NaN },
    { number: Number.POSITIVE_INFINITY },
    { number: 1 },
  ]), null);
});
