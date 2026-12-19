export interface SeriesCacheEntry {
  mediaId: string;
  lastUsed: number;
}

/**
 * Select least-recently-used series chapter caches for eviction.
 * Active, previewed and in-flight media IDs are supplied as protected IDs.
 */
export function selectSeriesCacheEvictions(
  entries: readonly SeriesCacheEntry[],
  maxEntries: number,
  protectedIds: ReadonlySet<string> = new Set(),
): string[] {
  const limit = Math.max(0, Math.floor(Number.isFinite(maxEntries) ? maxEntries : 0));
  const overflow = Math.max(0, entries.length - limit);
  if (overflow === 0) return [];

  return entries
    .filter(entry => !protectedIds.has(entry.mediaId))
    .slice()
    .sort((a, b) => a.lastUsed - b.lastUsed || a.mediaId.localeCompare(b.mediaId))
    .slice(0, overflow)
    .map(entry => entry.mediaId);
}
