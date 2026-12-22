/** Compute a centered scroll offset for a row inside its own scroll container. */
export function centeredListScrollTop(
  rowTop: number,
  rowHeight: number,
  viewportHeight: number,
  maxScrollTop: number,
): number {
  if (![rowTop, rowHeight, viewportHeight, maxScrollTop].every(Number.isFinite)) return 0;
  const max = Math.max(0, maxScrollTop);
  const height = Math.max(0, rowHeight);
  const viewport = Math.max(0, viewportHeight);
  const target = rowTop + height / 2 - viewport / 2;
  return Math.max(0, Math.min(max, target));
}
