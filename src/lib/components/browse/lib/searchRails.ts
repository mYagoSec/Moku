export interface HorizontalRailPointerState {
  pointerId: number;
  startX: number;
  startScrollLeft: number;
  dragged: boolean;
}

export function shouldShowKeywordSource(
  showOnlyResults: boolean,
  resultCount: number,
  loading: boolean,
): boolean {
  return !showOnlyResults || loading || resultCount > 0;
}

export function shouldStartHorizontalRailDrag(
  startX: number,
  currentX: number,
  threshold = 5,
): boolean {
  return Math.abs(currentX - startX) >= threshold;
}

export function horizontalRailScrollLeft(
  startScrollLeft: number,
  startX: number,
  currentX: number,
): number {
  return Math.max(0, startScrollLeft - (currentX - startX));
}
