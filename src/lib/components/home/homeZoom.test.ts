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

test("keeps heatmap cells and structural gaps physically stable while zooming in", () => {
  const normal = calculateHomeHeatmapLayout(720, 220, 1);
  const enlarged = calculateHomeHeatmapLayout(720, 220, 1.5);
  assert.equal(normal.columns, enlarged.columns);
  assert.equal(normal.columns, 52);
  assert.equal(normal.cellSize, 12);
  assert.equal(enlarged.cellSize * 1.5, normal.cellSize);
  assert.equal(enlarged.cellGap * 1.5, normal.cellGap);
  assert.equal(enlarged.dayGutter * 1.5, normal.dayGutter);
  assert.equal(enlarged.outerGap * 1.5, normal.outerGap);
  assert.equal(enlarged.padding * 1.5, normal.padding);
});

test("keeps the complete year visible at compact dimensions", () => {
  const compact = calculateHomeHeatmapLayout(420, 148, 1);
  assert.equal(compact.columns, 52);
  assert.equal(compact.cellSize, 6);
});

test("uses the compact panel height efficiently instead of shrinking the day cells", () => {
  const compactPanel = calculateHomeHeatmapLayout(720, 100, 1);
  assert.equal(compactPanel.columns, 52);
  assert.equal(compactPanel.cellSize, 9);
  assert.equal(compactPanel.cellGap, 1);
});

test("uses the available room for larger cells in a wide Home panel", () => {
  const roomy = calculateHomeHeatmapLayout(900, 130, 1);
  assert.equal(roomy.columns, 52);
  assert.equal(roomy.cellSize, 13);
});

test("retains natural zoom-out scaling", () => {
  const normal = calculateHomeHeatmapLayout(720, 220, 1);
  const zoomedOut = calculateHomeHeatmapLayout(720, 220, 0.75);
  assert.equal(zoomedOut.cellSize, normal.cellSize);
  assert.equal(zoomedOut.cellGap, normal.cellGap);
});
