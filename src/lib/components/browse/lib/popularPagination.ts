export type PopularPageMap = Map<string, number>;

/** Page number to request next for each source; zero means the source is exhausted. */
export function createPopularPageStates(sourceIds: readonly string[], firstPage = 1): PopularPageMap {
  const page = Number.isInteger(firstPage) && firstPage > 0 ? firstPage : 1;
  return new Map(sourceIds.map((sourceId) => [sourceId, page]));
}

export function getPopularNextPage(states: ReadonlyMap<string, number>, sourceId: string): number {
  const page = states.get(sourceId) ?? 0;
  return Number.isInteger(page) && page > 0 ? page : 0;
}

/**
 * Advances only the source whose current page produced this response.
 * A stale response cannot move a cursor that has already changed.
 */
export function setPopularPageResult(
  states: PopularPageMap,
  sourceId: string,
  requestedPage: number,
  hasNextPage: boolean,
): void {
  if (getPopularNextPage(states, sourceId) !== requestedPage) return;
  states.set(sourceId, hasNextPage ? requestedPage + 1 : 0);
}

export function hasPopularPagesRemaining(states: ReadonlyMap<string, number>): boolean {
  for (const page of states.values()) {
    if (Number.isInteger(page) && page > 0) return true;
  }
  return false;
}
