import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateHomeHeatmapLayout, homeZoomCompensation, normalizeHomeZoomFactor } from "#lib/components/home/homeZoom.ts";

test("normalizes invalid and out-of-range home zoom values", () => {
  assert.equal(normalizeHomeZoomFactor(Number.NaN), 1);
  assert.equal(normalizeHomeZoomFactor(0.1), 0.6);
  assert.equal(normalizeHomeZoomFactor(8), 4);
  assert.equal(homeZoomCompensation(0.8), 0.8);
  assert.equal(homeZoomCompensation(1.5), 1.5);
});

test("fills the measured panel width with all 53 calendar-year columns", () => {
  for (const width of [420, 720, 900, 1_400]) {
    const layout = calculateHomeHeatmapLayout(width, 1);
    const renderedWidth = layout.dayGutter + layout.outerGap +
      layout.columns * layout.cellSize + (layout.columns - 1) * layout.cellGap;
    assert.equal(layout.columns, 53);
    assert.ok(Math.abs(renderedWidth - width) < 0.001, `width mismatch at ${width}px: ${renderedWidth}`);
  }
});

test("keeps cells visually separated while adapting the gap to panel width", () => {
  const compact = calculateHomeHeatmapLayout(420, 1);
  const normal = calculateHomeHeatmapLayout(720, 1);
  const wide = calculateHomeHeatmapLayout(1_400, 1);
  assert.ok(compact.cellGap >= 1 && compact.cellGap < normal.cellGap);
  assert.ok(normal.cellGap > 2.5 && normal.cellGap < 3);
  assert.equal(wide.cellGap, 4);
  assert.ok(Math.abs(compact.cellSize / compact.cellGap - 4) < 0.001);
  assert.ok(Math.abs(normal.cellSize / normal.cellGap - 4) < 0.001);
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

test("keeps the rendered geometry stable across zoom-in and zoom-out", () => {
  const normal = calculateHomeHeatmapLayout(720, 1);
  for (const zoom of [0.75, 1.25, 1.5, 2]) {
    const scaled = calculateHomeHeatmapLayout(720, zoom);
    assert.equal(scaled.columns, normal.columns);
    for (const key of ["cellSize", "cellGap", "dayGutter", "outerGap", "padding", "monthHeight", "legendHeight", "legendPadding", "height"] as const) {
      assert.ok(Math.abs(scaled[key] * zoom - normal[key]) < 0.001, `${key} changed physical size at zoom ${zoom}`);
    }
  }
});

test("keeps a compact heatmap usable without horizontal scrolling", () => {
  const compact = calculateHomeHeatmapLayout(420, 1);
  assert.equal(compact.columns, 53);
  assert.ok(compact.cellSize > 5);
  assert.ok(compact.height > 80);
});


test("supports an explicitly measured number of calendar weeks", () => {
  const layout = calculateHomeHeatmapLayout(900, 1, 52)
  assert.equal(layout.columns, 52)
  const renderedWidth = layout.dayGutter + layout.outerGap +
    layout.columns * layout.cellSize + (layout.columns - 1) * layout.cellGap
  assert.ok(Math.abs(renderedWidth - 900) < 0.001)
})
