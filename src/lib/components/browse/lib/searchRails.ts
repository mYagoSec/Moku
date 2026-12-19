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
  error: string | null = null,
): boolean {
  return !showOnlyResults || (!loading && !error && resultCount > 0);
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
