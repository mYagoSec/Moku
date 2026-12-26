import { test } from "node:test";
import assert from "node:assert/strict";
import { computeLibraryVirtualWindow, resolveLibraryRowPitch, shouldUpdateLibraryVirtualWindow } from "#lib/core/libraryVirtualWindow.ts";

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
  assert.equal(window.endIndex, 58);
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


test("does not invalidate the virtual list while scrolling within the same row", () => {
  assert.equal(shouldUpdateLibraryVirtualWindow(10, 249, 250), false);
  assert.equal(shouldUpdateLibraryVirtualWindow(510, 749, 250), false);
});

test("updates the virtual list only when the scroll crosses a row boundary", () => {
  assert.equal(shouldUpdateLibraryVirtualWindow(249, 250, 250), true);
  assert.equal(shouldUpdateLibraryVirtualWindow(750, 499, 250), true);
  assert.equal(shouldUpdateLibraryVirtualWindow(100, 900, 250), true);
});

test("uses safe measurements for invalid scroll or row values", () => {
  assert.equal(shouldUpdateLibraryVirtualWindow(Number.NaN, 0.5, Number.NaN), false);
  assert.equal(shouldUpdateLibraryVirtualWindow(0, 1, Number.NaN), true);
});


test("uses the actual next-row offset instead of the first card height", () => {
  assert.equal(resolveLibraryRowPitch(240, 16, 100, 370), 270);
});

test("falls back safely when a next row is not mounted or measurement is invalid", () => {
  assert.equal(resolveLibraryRowPitch(240, 16, 100, null), 256);
  assert.equal(resolveLibraryRowPitch(0, 0, 0, Number.NaN), 1);
});


test("keeps six rows of overscan by default for smooth fast scrolling", () => {
  const window = computeLibraryVirtualWindow(10_000, 5, 250, 25_000, 750)
  assert.equal(window.firstRow, 94)
  assert.equal(window.lastRow, 109)
})
