import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeMissingChapterNumbers,
  countMissingChapterNumbers,
  mapChapterGapMarkers,
  type ChapterGapRange,
} from "#lib/core/chapterGaps.ts";

const chapters = (...numbers: number[]) => numbers.map((number) => ({ number }));

test("reports no gaps for a continuous integer sequence", () => {
  const result = analyzeMissingChapterNumbers(chapters(1, 2, 3, 4, 5));
  assert.equal(result.missingChapterCount, 0);
  assert.deepEqual(result.ranges, []);
});

test("counts 1,2,3,7,8 as three missing chapters", () => {
  const result = analyzeMissingChapterNumbers(chapters(1, 2, 3, 7, 8));
  assert.equal(result.missingChapterCount, 3);
  assert.deepEqual(result.ranges, [{
    after: 3, before: 7, missingCount: 3, firstMissing: 4, lastMissing: 6,
  }]);
});

test("counts the long internal gap between chapters 3 and 34", () => {
  const result = analyzeMissingChapterNumbers(chapters(3, 34, 35, 36, 37, 38));
  assert.equal(result.missingChapterCount, 30);
  assert.deepEqual(result.ranges, [{
    after: 3, before: 34, missingCount: 30, firstMissing: 4, lastMissing: 33,
  }]);
});

test("returns the exact boundaries and missing numbers for a single gap", () => {
  const result = analyzeMissingChapterNumbers(chapters(1, 2, 5, 6));
  assert.equal(result.missingChapterCount, 2);
  assert.deepEqual(result.ranges, [{
    after: 2, before: 5, missingCount: 2, firstMissing: 3, lastMissing: 4,
  }]);
  assert.equal(countMissingChapterNumbers(chapters(1, 2, 5, 6)), 2);
});

test("sums multiple disjoint ranges without duplicating the count", () => {
  const result = analyzeMissingChapterNumbers(chapters(1, 3, 4, 7, 8, 11));
  assert.equal(result.missingChapterCount, 5);
  assert.deepEqual(result.ranges, [
    { after: 1, before: 3, missingCount: 1, firstMissing: 2, lastMissing: 2 },
    { after: 4, before: 7, missingCount: 2, firstMissing: 5, lastMissing: 6 },
    { after: 8, before: 11, missingCount: 2, firstMissing: 9, lastMissing: 10 },
  ]);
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

test("combines duplicate releases from different scanlators", () => {
  const inventory = [
    { number: 1, scanlator: "A" },
    { number: 2, scanlator: "A" },
    { number: 2, scanlator: "B" },
    { number: 3, scanlator: "B" },
    { number: 4, scanlator: "B" },
  ];
  const result = analyzeMissingChapterNumbers(inventory);
  assert.equal(result.missingChapterCount, 0);
  assert.deepEqual(result.ranges, []);
});

test("ignores decimal specials while checking integer chapters", () => {
  assert.equal(countMissingChapterNumbers(chapters(1, 2, 2.5, 3, 4, 4.5)), 0);
  const result = analyzeMissingChapterNumbers(chapters(1, 2, 2.5, 5));
  assert.equal(result.missingChapterCount, 2);
  assert.deepEqual(result.ranges, [{
    after: 2, before: 5, missingCount: 2, firstMissing: 3, lastMissing: 4,
  }]);
});

test("returns unknown for sparse sequences without evidence of unit numbering", () => {
  const result = analyzeMissingChapterNumbers(chapters(1, 3, 5, 7));
  assert.equal(result.missingChapterCount, null);
  assert.deepEqual(result.ranges, []);
});

test("ignores non-positive, non-finite and unnumbered entries", () => {
  assert.equal(countMissingChapterNumbers([
    { number: null }, { number: 0 }, { number: -1 },
    { number: Number.NaN }, { number: Number.POSITIVE_INFINITY }, { number: 1 },
  ]), null);
});

test("maps ascending and descending markers to the first visible boundary copy", () => {
  const range: ChapterGapRange = {
    after: 3, before: 7, missingCount: 3, firstMissing: 4, lastMissing: 6,
  };
  const ascending = mapChapterGapMarkers([
    { id: "three", number: 3 },
    { id: "seven-a", number: 7 },
    { id: "seven-b", number: 7 },
    { id: "eight", number: 8 },
  ], [range], "asc");
  assert.deepEqual([...ascending.entries()], [["seven-a", range]]);

  const descending = mapChapterGapMarkers([
    { id: "eight", number: 8 },
    { id: "seven-a", number: 7 },
    { id: "seven-b", number: 7 },
    { id: "three", number: 3 },
  ], [range], "desc");
  assert.deepEqual([...descending.entries()], [["three", range]]);
});

test("does not place a range marker when filtering hides either boundary", () => {
  const range: ChapterGapRange = {
    after: 3, before: 7, missingCount: 3, firstMissing: 4, lastMissing: 6,
  };
  const markers = mapChapterGapMarkers([
    { id: "three", number: 3 }, { id: "eight", number: 8 },
  ], [range], "asc");
  assert.equal(markers.size, 0);
});
