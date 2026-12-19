import { test } from "node:test";
import assert from "node:assert/strict";
import { computeLibraryVirtualWindow } from "#lib/core/libraryVirtualWindow.ts";

test("keeps the complete small library visible", () => {
  const window = computeLibraryVirtualWindow(12, 4, 260, 0, 800);
  assert.equal(window.startIndex, 0);
  assert.equal(window.endIndex, 12);
  assert.equal(window.topPadding, 0);
  assert.equal(window.bottomPadding, 0);
});

test("mounts a bounded window for a large grid without capping its total items", () => {
  const window = computeLibraryVirtualWindow(10_000, 5, 250, 25_000, 750, 2);
  assert.equal(window.totalRows, 2_000);
  assert.equal(window.firstRow, 98);
  assert.equal(window.lastRow, 105);
  assert.equal(window.startIndex, 490);
  assert.equal(window.endIndex, 525);
  assert.equal(window.topPadding, 24_500);
  assert.equal(window.bottomPadding, (2_000 - 105) * 250);
});

test("virtualizes list mode as one item per row", () => {
  const window = computeLibraryVirtualWindow(1_000, 1, 80, 4_000, 400, 3);
  assert.equal(window.firstRow, 47);
  assert.equal(window.startIndex, 47);
  assert.equal(window.endIndex, 56);
});

test("keeps the final rows reachable when the scroll position is near the end", () => {
  const window = computeLibraryVirtualWindow(101, 4, 200, 1_000_000, 600, 2);
  assert.equal(window.lastRow, window.totalRows);
  assert.equal(window.endIndex, 101);
  assert.equal(window.bottomPadding, 0);
});

test("handles empty input and invalid measurements safely", () => {
  assert.deepEqual(
    computeLibraryVirtualWindow(0, 0, 0, 0, 0),
    {
      startIndex: 0, endIndex: 0, totalRows: 0,
      firstRow: 0, lastRow: 0, topPadding: 0, bottomPadding: 0,
    },
  );
  const window = computeLibraryVirtualWindow(Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN);
  assert.equal(window.totalRows, 0);
});
