export interface HomeHeatmapLayout {
  cellSize: number;
  columns: number;
  cellGap: number;
  dayGutter: number;
  outerGap: number;
  padding: number;
  monthHeight: number;
  legendHeight: number;
  legendPadding: number;
  height: number;
}

export function normalizeHomeZoomFactor(value: number): number {
  return Number.isFinite(value) ? Math.max(0.6, Math.min(4, value)) : 1;
}

/**
 * getBoundingClientRect() reports dimensions after CSS zoom. Compensate in
 * both directions so the grid continues to fill the same rendered panel area.
 */
export function homeZoomCompensation(value: number): number {
  return normalizeHomeZoomFactor(value);
}

/**
 * Keeps every week of the selected calendar year visible while using the complete measured panel width.
 * The spacing grows on wider layouts so daily cells remain visually distinct;
 * the component height is calculated from the actual seven-row grid and labels.
 *
 * Width is read from getBoundingClientRect(), so it is already in rendered pixels.
 * Returned dimensions are converted back to CSS pixels for the document zoom.
 */
export function calculateHomeHeatmapLayout(width: number, zoomValue: number, columnCount = 53): HomeHeatmapLayout {
  const zoom = homeZoomCompensation(zoomValue);
  const rows = 7;
  const columns = Number.isFinite(columnCount) ? Math.max(1, Math.floor(columnCount)) : 53;
  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;

  const physicalDayGutter = 26;
  const physicalOuterGap = 3;
  const physicalPadding = 1;
  const physicalMonthHeight = 14;
  const physicalLegendHeight = 16;
  const physicalLegendPadding = 2;

  const usableGridWidth = Math.max(0, safeWidth - physicalDayGutter - physicalOuterGap);
  // Keep each square about four times wider than its gap. This creates enough
  // visual separation without sacrificing the full 52-week width on compact layouts.
  const physicalCellGap = Math.min(4, Math.max(1, usableGridWidth / (columns * 5 - 1)));
  const physicalCellSize = Math.max(
    1,
    (usableGridWidth - (columns - 1) * physicalCellGap) / columns,
  );

  // The cell grid has one pixel of vertical padding on both sides. Month and
  // legend labels get explicit line boxes so their text cannot be clipped.
  const physicalGridHeight = rows * physicalCellSize +
    (rows - 1) * physicalCellGap + 2 * physicalPadding;
  const physicalHeight = physicalMonthHeight + 2 * physicalOuterGap +
    physicalGridHeight + physicalLegendHeight;

  return {
    cellSize: physicalCellSize / zoom,
    columns,
    cellGap: physicalCellGap / zoom,
    dayGutter: physicalDayGutter / zoom,
    outerGap: physicalOuterGap / zoom,
    padding: physicalPadding / zoom,
    monthHeight: physicalMonthHeight / zoom,
    legendHeight: physicalLegendHeight / zoom,
    legendPadding: physicalLegendPadding / zoom,
    height: physicalHeight / zoom,
  };
}
