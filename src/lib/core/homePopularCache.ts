import type { Manga } from "#lib/types/manga.ts";

export const HOME_POPULAR_CACHE_TTL_MS = 10 * 60 * 1000;

export interface HomePopularSnapshot {
  sourceIds: string[];
  updatedAt: number;
  items: Manga[];
}

let snapshot: HomePopularSnapshot | null = null;

function sourceKey(sourceIds: readonly string[]): string {
  return [...new Set(sourceIds)].sort().join("\u0000");
}

export function readHomePopularSnapshot(
  sourceIds: readonly string[],
  now = Date.now(),
): { items: Manga[]; updatedAt: number; stale: boolean } | null {
  if (!snapshot || sourceKey(snapshot.sourceIds) !== sourceKey(sourceIds)) return null;
  return {
    items: snapshot.items,
    updatedAt: snapshot.updatedAt,
    stale: now - snapshot.updatedAt >= HOME_POPULAR_CACHE_TTL_MS,
  };
}

export function writeHomePopularSnapshot(
  sourceIds: readonly string[],
  items: readonly Manga[],
  now = Date.now(),
): void {
  snapshot = {
    sourceIds: [...new Set(sourceIds)],
    updatedAt: now,
    items: [...items],
  };
}

export function clearHomePopularSnapshot(): void {
  snapshot = null;
}

/** True only when at least one selected source returned a valid response. */
export function shouldReplaceHomePopularSnapshot(successfulSourceCount: number): boolean {
  return Number.isFinite(successfulSourceCount) && successfulSourceCount > 0;
}
