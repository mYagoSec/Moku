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
  const physicalCellGap = 3;
  const physicalDayGutter = 28;
  const physicalOuterGap = 4;
  const physicalPadding = 4;
  const physicalLegendHeight = 20;
  const physicalMonthHeight = 14;

  const usableHeight = Math.max(0, height - physicalLegendHeight - physicalMonthHeight -
    2 * physicalOuterGap - (rows - 1) * physicalCellGap);
  const physicalCellSize = Math.max(11, Math.min(17, Math.floor(usableHeight / rows)));
  const columns = Math.max(4, Math.floor((Math.max(0, width) - physicalDayGutter -
    physicalCellGap * 3) / (physicalCellSize + physicalCellGap)));

  return {
    cellSize: physicalCellSize / zoom,
    columns,
    cellGap: physicalCellGap / zoom,
    dayGutter: physicalDayGutter / zoom,
    outerGap: physicalOuterGap / zoom,
    padding: physicalPadding / zoom,
  };
}
