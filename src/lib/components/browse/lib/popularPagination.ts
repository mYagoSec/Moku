export type PopularPageMap = Map<string, number>;

import { shuffleItems } from "./shuffle.ts";

/** Keep Popular's page-round barriers small so slow sources cannot hold back a large pool. */
export const POPULAR_SOURCE_BATCH_SIZE = 8;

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


export interface PopularResultQueue<T> {
  sourceId: string;
  items: readonly T[];
}

/** Interleave a bounded preview from each source that has responded so far. */
export function interleavePopularPreviewResults<T>(
  queues: readonly PopularResultQueue<T>[],
  maxItemsPerSource = 6,
): T[] {
  const limit = Number.isFinite(maxItemsPerSource)
    ? Math.max(1, Math.floor(maxItemsPerSource))
    : 6;
  return interleavePopularResults(queues.map((queue) => ({
    sourceId: queue.sourceId,
    items: queue.items.slice(0, limit),
  })));
}

/** Interleave source results round-robin while preserving each source's order. */

/** Randomize source order and each source's rows, then interleave to avoid long source streaks. */
export function shufflePopularResultsBySource<T>(
  items: readonly T[],
  sourceIdOf: (item: T) => string | null | undefined,
  random: () => number = Math.random,
): T[] {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const sourceId = sourceIdOf(item)?.trim() || "__unknown__";
    const queue = grouped.get(sourceId) ?? [];
    queue.push(item);
    grouped.set(sourceId, queue);
  }

  const queues = shuffleItems([...grouped.entries()], random).map(([sourceId, sourceItems]) => ({
    sourceId,
    items: shuffleItems(sourceItems, random),
  }));
  return interleavePopularResults(queues);
}

export function interleavePopularResults<T>(queues: readonly PopularResultQueue<T>[]): T[] {
  const merged: T[] = [];
  const maxLength = queues.reduce((max, queue) => Math.max(max, queue.items.length), 0);
  for (let index = 0; index < maxLength; index++) {
    for (const queue of queues) {
      if (index < queue.items.length) merged.push(queue.items[index]);
    }
  }
  return merged;
}

export interface PopularPageCheckpoint<T> {
  nextPageBySource: PopularPageMap;
  pageCountBySource: Map<string, number>;
  pendingItemsBySource: Map<string, T[]>;
}

/**
 * Atomically records one completed source page for navigation-safe resume.
 * A stale completion cannot advance the cursor or append duplicate checkpoint data.
 */
export function recordPopularPageCheckpoint<T>(
  checkpoint: PopularPageCheckpoint<T>,
  sourceId: string,
  requestedPage: number,
  hasNextPage: boolean,
  items: readonly T[],
): boolean {
  if (getPopularNextPage(checkpoint.nextPageBySource, sourceId) !== requestedPage) return false;

  setPopularPageResult(checkpoint.nextPageBySource, sourceId, requestedPage, hasNextPage);
  checkpoint.pageCountBySource.set(
    sourceId,
    (checkpoint.pageCountBySource.get(sourceId) ?? 0) + 1,
  );
  if (items.length > 0) {
    const pending = checkpoint.pendingItemsBySource.get(sourceId) ?? [];
    checkpoint.pendingItemsBySource.set(sourceId, [...pending, ...items]);
  }
  return true;
}
