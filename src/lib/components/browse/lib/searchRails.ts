export interface HorizontalRailPointerState {
  pointerId: number;
  startX: number;
  startY: number;
  startScrollLeft: number;
  dragged: boolean;
}

export function shouldShowKeywordSource(
  showOnlyResults: boolean,
  resultCount: number,
  loading: boolean,
  error: string | null = null,
): boolean {
  return !showOnlyResults || (!loading && !error && resultCount > 0);
}

export function shouldStartHorizontalRailDrag(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  threshold = 8,
): boolean {
  const deltaX = Math.abs(currentX - startX);
  const deltaY = Math.abs(currentY - startY);
  // Require a deliberate horizontal gesture; normal click jitter and vertical
  // movement must not turn a card activation into a cancelled drag.
  return deltaX >= threshold && deltaX >= deltaY * 1.2;
}

export function shouldShowPopularLoadingSkeleton(
  loadingSources: boolean,
  popularLoading: boolean,
  resultCount: number,
): boolean {
  return resultCount === 0 && (loadingSources || popularLoading);
}

export function horizontalRailScrollLeft(
  startScrollLeft: number,
  startX: number,
  currentX: number,
): number {
  return Math.max(0, startScrollLeft - (currentX - startX));
}


export interface KeywordSourceSearchState {
  loading: boolean;
  error: string | null;
  mangas: readonly unknown[];
}

export interface KeywordSourceSearchSummary {
  total: number;
  completed: number;
  loading: number;
  failed: number;
  withResults: number;
  empty: number;
}

/** Summarize source-level outcomes without treating an error as an empty result. */
export function summarizeKeywordSourceStates(
  sources: readonly KeywordSourceSearchState[],
): KeywordSourceSearchSummary {
  let loading = 0;
  let failed = 0;
  let withResults = 0;
  let empty = 0;

  for (const source of sources) {
    if (source.loading) loading++;
    if (source.error) failed++;
    if (source.mangas.length > 0) withResults++;
    if (!source.loading && !source.error && source.mangas.length === 0) empty++;
  }

  return {
    total: sources.length,
    completed: sources.length - loading,
    loading,
    failed,
    withResults,
    empty,
  };
}
