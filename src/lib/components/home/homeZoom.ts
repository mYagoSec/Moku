export interface HomeHeatmapLayout {
  cellSize: number;
  columns: number;
  cellGap: number;
  dayGutter: number;
  outerGap: number;
  padding: number;
}

export function normalizeHomeZoomFactor(value: number): number {
  return Number.isFinite(value) ? Math.max(0.6, Math.min(4, value)) : 1;
}

/** Zoom-in needs compact structural spacing while text and icons keep scaling. */
export function homeZoomCompensation(value: number): number {
  return Math.max(1, normalizeHomeZoomFactor(value));
}

/** Uses the already-zoomed rectangle, then converts physical cell dimensions to CSS pixels. */
export function calculateHomeHeatmapLayout(width: number, height: number, zoomValue: number): HomeHeatmapLayout {
  const zoom = homeZoomCompensation(zoomValue);
  const rows = 7;
  const columns = 52;
  // The Home panel is intentionally compact. Keep the fixed label rows lean so
  // the seven reading-day rows receive the available height instead of shrinking
  // to tiny cells at the user's normal 152px panel size.
  const physicalCellGap = 1;
  const physicalDayGutter = 20;
  const physicalOuterGap = 2;
  const physicalPadding = 1;
  const physicalLegendHeight = 12;
  const physicalMonthHeight = 10;

  const usableHeight = Math.max(0, height - physicalLegendHeight - physicalMonthHeight -
    2 * physicalOuterGap - (rows - 1) * physicalCellGap - 2 * physicalPadding);
  const usableWidth = Math.max(0, width - physicalDayGutter -
    2 * physicalOuterGap - 2 * physicalPadding - (columns - 1) * physicalCellGap);
  const physicalCellSize = Math.max(6, Math.min(16,
    Math.floor(usableHeight / rows),
    Math.floor(usableWidth / columns),
  ));

  return {
    cellSize: physicalCellSize / zoom,
    columns,
    cellGap: physicalCellGap / zoom,
    dayGutter: physicalDayGutter / zoom,
    outerGap: physicalOuterGap / zoom,
    padding: physicalPadding / zoom,
  };
}
