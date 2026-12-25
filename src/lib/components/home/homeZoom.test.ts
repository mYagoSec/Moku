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

test("fills the measured panel width with all 52 weekly columns", () => {
  for (const width of [420, 720, 900, 1_400]) {
    const layout = calculateHomeHeatmapLayout(width, 1);
    const renderedWidth = layout.dayGutter + layout.outerGap +
      layout.columns * layout.cellSize + (layout.columns - 1) * layout.cellGap;
    assert.equal(layout.columns, 52);
    assert.ok(Math.abs(renderedWidth - width) < 0.001, `width mismatch at ${width}px: ${renderedWidth}`);
  }
});

test("uses more breathing room between cells as the panel becomes wider", () => {
  const compact = calculateHomeHeatmapLayout(420, 1);
  const normal = calculateHomeHeatmapLayout(720, 1);
  const wide = calculateHomeHeatmapLayout(1_400, 1);
  assert.ok(compact.cellGap >= 1 && compact.cellGap < normal.cellGap);
  assert.ok(normal.cellGap <= 2);
  assert.equal(wide.cellGap, 2);
  assert.ok(wide.cellSize > normal.cellSize);
});

test("reserves complete line boxes for month labels and the legend", () => {
  const layout = calculateHomeHeatmapLayout(1_020, 1);
  const expectedGridHeight = 7 * layout.cellSize + 6 * layout.cellGap + 2 * layout.padding;
  const expectedHeight = layout.monthHeight + 2 * layout.outerGap +
    expectedGridHeight + layout.legendHeight;
  assert.equal(layout.monthHeight, 14);
  assert.equal(layout.legendHeight, 16);
  assert.equal(layout.legendPadding, 2);
  assert.ok(Math.abs(layout.height - expectedHeight) < 0.001);
});

test("keeps the physical layout stable when rendered dimensions are compensated for zoom", () => {
  const normal = calculateHomeHeatmapLayout(720, 1);
  const enlarged = calculateHomeHeatmapLayout(720, 1.5);
  assert.equal(normal.columns, enlarged.columns);
  for (const key of ["cellSize", "cellGap", "dayGutter", "outerGap", "padding", "monthHeight", "legendHeight", "legendPadding", "height"] as const) {
    assert.ok(Math.abs(enlarged[key] * 1.5 - normal[key]) < 0.001, `${key} did not scale consistently`);
  }
});

test("keeps a compact heatmap usable without horizontal scrolling", () => {
  const compact = calculateHomeHeatmapLayout(420, 1);
  assert.equal(compact.columns, 52);
  assert.ok(compact.cellSize > 5);
  assert.ok(compact.height > 80);
});

test("retains natural zoom-out scaling", () => {
  const normal = calculateHomeHeatmapLayout(720, 1);
  const zoomedOut = calculateHomeHeatmapLayout(720, 0.75);
  assert.equal(zoomedOut.cellSize, normal.cellSize);
  assert.equal(zoomedOut.cellGap, normal.cellGap);
  assert.equal(zoomedOut.height, normal.height);
});
