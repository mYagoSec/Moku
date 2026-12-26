export interface LibraryVirtualWindow {
  startIndex: number;
  endIndex: number;
  totalRows: number;
  firstRow: number;
  lastRow: number;
  topPadding: number;
  bottomPadding: number;
}

/**
 * Calculates the rows mounted by the library grid/list.
 * The source array remains complete; only DOM nodes outside this window are skipped.
 * rowHeight includes the vertical gap between neighboring rows.
 */
export function computeLibraryVirtualWindow(
  itemCount: number,
  columns: number,
  rowHeight: number,
  scrollTop: number,
  viewportHeight: number,
  overscan = 3,
): LibraryVirtualWindow {
  const count = Math.max(0, Math.floor(Number.isFinite(itemCount) ? itemCount : 0));
  const perRow = Math.max(1, Math.floor(Number.isFinite(columns) ? columns : 1));
  const height = Math.max(1, Number.isFinite(rowHeight) ? rowHeight : 1);
  const scroll = Math.max(0, Number.isFinite(scrollTop) ? scrollTop : 0);
  const viewport = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 1);
  const extra = Math.max(0, Math.floor(Number.isFinite(overscan) ? overscan : 0));
  const totalRows = Math.ceil(count / perRow);

  if (totalRows === 0) {
    return {
      startIndex: 0, endIndex: 0, totalRows: 0,
      firstRow: 0, lastRow: 0, topPadding: 0, bottomPadding: 0,
    };
  }

  const visibleRows = Math.max(1, Math.ceil(viewport / height));
  const maxFirstRow = Math.max(0, totalRows - visibleRows - extra);
  const firstRow = Math.min(
    Math.max(0, Math.floor(scroll / height) - extra),
    maxFirstRow,
  );
  const lastRow = Math.min(totalRows, firstRow + visibleRows + extra * 2);

  return {
    startIndex: firstRow * perRow,
    endIndex: Math.min(count, lastRow * perRow),
    totalRows,
    firstRow,
    lastRow,
    topPadding: firstRow * height,
    bottomPadding: Math.max(0, (totalRows - lastRow) * height),
  };
}


/**
 * The virtual window changes only when scrolling crosses a row boundary.
 * Avoid invalidating the Svelte each-block for every pixel/frame in between.
 */
export function shouldUpdateLibraryVirtualWindow(
  currentScrollTop: number,
  nextScrollTop: number,
  rowHeight: number,
): boolean {
  const height = Number.isFinite(rowHeight) && rowHeight > 0 ? rowHeight : 1
  const current = Math.max(0, Number.isFinite(currentScrollTop) ? currentScrollTop : 0)
  const next = Math.max(0, Number.isFinite(nextScrollTop) ? nextScrollTop : 0)
  return Math.floor(current / height) !== Math.floor(next / height)
}


/** Prefer the measured distance between row starts over one card's height. */
export function resolveLibraryRowPitch(
  firstItemHeight: number,
  rowGap: number,
  firstRowTop: number,
  nextRowTop: number | null,
): number {
  const measured = nextRowTop === null ? Number.NaN : nextRowTop - firstRowTop;
  if (Number.isFinite(measured) && measured > 0) return measured;
  const fallback = firstItemHeight + rowGap;
  return Number.isFinite(fallback) && fallback > 0 ? fallback : 1;
}
