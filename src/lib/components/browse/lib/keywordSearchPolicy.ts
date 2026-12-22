/** Delay after the last keystroke before querying all enabled search sources. */
export const KEYWORD_SEARCH_DEBOUNCE_MS = 220;

/** Number of results rendered per source before the rail grows on scroll. */
export const KEYWORD_GROUP_RENDER_PAGE = 6;

/** Initial Popular grid render count, sized for a 3–4 row wide desktop viewport. */
export const POPULAR_INITIAL_RENDER_COUNT = 48;

/** Keep browser high-priority image requests focused on the first visible Popular cards. */
export const POPULAR_COVER_HIGH_PRIORITY_COUNT = 8;

export function popularCoverPriority(index: number): number {
  return Number.isInteger(index) && index >= 0 && index < POPULAR_COVER_HIGH_PRIORITY_COUNT ? 1 : 0;
}

/** Attach image priority only after limiting Popular to cards mounted by the UI. */
export function renderPopularResults<T extends object>(
  results: readonly T[],
  renderCount: number,
): Array<T & { _priority: number }> {
  const limit = Number.isFinite(renderCount) ? Math.max(0, Math.floor(renderCount)) : 0;
  return results.slice(0, limit).map((manga, index) => ({
    ...manga,
    _priority: popularCoverPriority(index),
  }));
}

/** Keep keyword high-priority cover requests bounded across every source rail. */
export const KEYWORD_COVER_HIGH_PRIORITY_COUNT = 8;

export function keywordCoverPriority(index: number): number {
  return Number.isInteger(index) && index >= 0 && index < KEYWORD_COVER_HIGH_PRIORITY_COUNT ? 1 : 0;
}

/** Start with a compact rail while preserving searches the user already expanded. */
export function initialKeywordRenderCount(savedCount?: number | null): number {
  const normalizedSavedCount = Number.isFinite(savedCount)
    ? Math.max(0, Math.floor(savedCount as number))
    : 0;
  return Math.max(KEYWORD_GROUP_RENDER_PAGE, normalizedSavedCount);
}

/** Expand one source rail by a page without exceeding the results already loaded. */
export function nextKeywordRenderCount(currentCount: number, availableCount: number): number {
  const current = Number.isFinite(currentCount) ? Math.max(0, Math.floor(currentCount)) : 0;
  const available = Number.isFinite(availableCount) ? Math.max(0, Math.floor(availableCount)) : 0;
  return Math.min(current + KEYWORD_GROUP_RENDER_PAGE, available);
}

/** Bound remote keyword requests so large source pools cannot overwhelm the sandbox. */
export const KEYWORD_SEARCH_CONCURRENCY = 4;

/** Run source tasks progressively with a fixed worker pool and cooperative cancellation. */
export async function runKeywordTasks<T>(
  items: readonly T[],
  task: (item: T) => Promise<void>,
  signal: AbortSignal,
  concurrency = KEYWORD_SEARCH_CONCURRENCY,
): Promise<void> {
  let cursor = 0;
  const workerCount = Math.min(
    items.length,
    Math.max(1, Math.floor(Number.isFinite(concurrency) ? concurrency : KEYWORD_SEARCH_CONCURRENCY)),
  );
  async function worker() {
    while (!signal.aborted) {
      const index = cursor++;
      if (index >= items.length) return;
      await task(items[index]).catch(() => {});
    }
  }
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
}
