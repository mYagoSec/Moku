import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateHomeHeatmapLayout, homeZoomCompensation, normalizeHomeZoomFactor } from "#lib/components/home/homeZoom.ts";

test("normalizes invalid and out-of-range home zoom values", () => {
  assert.equal(normalizeHomeZoomFactor(Number.NaN), 1);
  assert.equal(normalizeHomeZoomFactor(0.1), 0.6);
  assert.equal(normalizeHomeZoomFactor(8), 4);
  assert.equal(homeZoomCompensation(0.8), 1);
  assert.equal(homeZoomCompensation(1.5), 1.5);
});

test("keeps the complete 52-week heatmap inside the width available to it", () => {
  const layout = calculateHomeHeatmapLayout(720, 1);
  assert.equal(layout.columns, 52);
  assert.equal(layout.cellSize, 12);
  assert.equal(52 * layout.cellSize + 51 * layout.cellGap + layout.dayGutter + 2 * layout.outerGap, 699);
});

test("grows square cells and panel height with a wide Home quadrante", () => {
  const normal = calculateHomeHeatmapLayout(900, 1);
  const wide = calculateHomeHeatmapLayout(1_400, 1);

  assert.equal(normal.columns, 52);
  assert.equal(normal.cellSize, 15);
  assert.equal(normal.height, 139);
  assert.equal(wide.columns, 52);
  assert.equal(wide.cellSize, 25);
  assert.equal(wide.height, 209);
  assert.ok(wide.height > normal.height);
});

test("derives the panel height from seven rows plus month labels and legend", () => {
  const layout = calculateHomeHeatmapLayout(1_400, 1);
  const expectedHeight = 7 * layout.cellSize + 12 + 10 + 2 * 2 + 6 * layout.cellGap + 2 * layout.padding;
  assert.equal(layout.height, expectedHeight);
});

test("keeps the physical cell layout stable when rendered dimensions are compensated for zoom", () => {
  const normal = calculateHomeHeatmapLayout(720, 1);
  const enlarged = calculateHomeHeatmapLayout(720, 1.5);
  assert.equal(normal.columns, enlarged.columns);
  assert.equal(enlarged.cellSize * 1.5, normal.cellSize);
  assert.equal(enlarged.cellGap * 1.5, normal.cellGap);
  assert.equal(enlarged.dayGutter * 1.5, normal.dayGutter);
  assert.equal(enlarged.outerGap * 1.5, normal.outerGap);
  assert.equal(enlarged.padding * 1.5, normal.padding);
  assert.equal(enlarged.height * 1.5, normal.height);
});

test("keeps a compact heatmap usable without forcing horizontal scrolling", () => {
  const compact = calculateHomeHeatmapLayout(420, 1);
  assert.equal(compact.columns, 52);
  assert.equal(compact.cellSize, 6);
  assert.equal(compact.height, 76);
});

test("retains natural zoom-out scaling", () => {
  const normal = calculateHomeHeatmapLayout(720, 1);
  const zoomedOut = calculateHomeHeatmapLayout(720, 0.75);
  assert.equal(zoomedOut.cellSize, normal.cellSize);
  assert.equal(zoomedOut.cellGap, normal.cellGap);
  assert.equal(zoomedOut.height, normal.height);
});
