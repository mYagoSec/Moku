export interface HomeHeatmapLayout {
  cellSize: number;
  columns: number;
  cellGap: number;
  dayGutter: number;
  outerGap: number;
  padding: number;
  height: number;
}

export function normalizeHomeZoomFactor(value: number): number {
  return Number.isFinite(value) ? Math.max(0.6, Math.min(4, value)) : 1;
}

/** Zoom-in needs compact structural spacing while text and icons keep scaling. */
export function homeZoomCompensation(value: number): number {
  return Math.max(1, normalizeHomeZoomFactor(value));
}

/**
 * Keeps all 52 weeks visible and sizes square cells from the real container width.
 * The component height follows the resulting seven-row grid, instead of relying on
 * a fixed-height Home panel that leaves unused horizontal space on wide windows.
 *
 * Width is read from getBoundingClientRect(), so it is already in rendered pixels.
 * Returned dimensions are converted back to CSS pixels for the document zoom.
 */
export function calculateHomeHeatmapLayout(width: number, zoomValue: number): HomeHeatmapLayout {
  const zoom = homeZoomCompensation(zoomValue);
  const rows = 7;
  const columns = 52;
  const physicalCellGap = 1;
  const physicalDayGutter = 20;
  const physicalOuterGap = 2;
  const physicalPadding = 1;
  const physicalLegendHeight = 12;
  const physicalMonthHeight = 10;

  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const usableWidth = Math.max(0, safeWidth - physicalDayGutter -
    2 * physicalOuterGap - 2 * physicalPadding - (columns - 1) * physicalCellGap);
  const physicalCellSize = Math.max(1, Math.floor(usableWidth / columns));

  const physicalHeight = rows * physicalCellSize + physicalLegendHeight + physicalMonthHeight +
    2 * physicalOuterGap + (rows - 1) * physicalCellGap + 2 * physicalPadding;

  return {
    cellSize: physicalCellSize / zoom,
    columns,
    cellGap: physicalCellGap / zoom,
    dayGutter: physicalDayGutter / zoom,
    outerGap: physicalOuterGap / zoom,
    padding: physicalPadding / zoom,
    height: Math.ceil(physicalHeight / zoom),
  };
}
