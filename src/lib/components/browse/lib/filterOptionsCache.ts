type CacheEntry<T> = {
  promise: Promise<T>;
  expiresAt: number;
};

const FILTER_OPTIONS_TTL_MS = 15 * 60 * 1000;
const MAX_FILTER_OPTION_CACHE_ENTRIES = 256;
const cache = new Map<string, CacheEntry<unknown>>();

/**
 * Reuse a source's filter tree across TagTab remounts and concurrent searches.
 * Failed requests are removed immediately so a later search can retry.
 */
export function loadCachedFilterOptions<T>(
  sourceId: string,
  fetch: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const existing = cache.get(sourceId) as CacheEntry<T> | undefined;
  if (existing && (existing.expiresAt === 0 || existing.expiresAt > now)) {
    // Refresh insertion order so the least recently used resolved entry is evicted first.
    cache.delete(sourceId);
    cache.set(sourceId, existing);
    return existing.promise;
  }
  if (existing) cache.delete(sourceId);

  while (cache.size >= MAX_FILTER_OPTION_CACHE_ENTRIES) {
    const oldestResolved = [...cache.entries()].find(([, entry]) => entry.expiresAt > 0);
    if (!oldestResolved) break;
    cache.delete(oldestResolved[0]);
  }

  const promise = Promise.resolve().then(fetch);
  cache.set(sourceId, { promise, expiresAt: 0 });

  void promise.then(
    () => {
      if (cache.get(sourceId)?.promise !== promise) return;
      cache.delete(sourceId);
      cache.set(sourceId, {
        promise,
        expiresAt: Date.now() + FILTER_OPTIONS_TTL_MS,
      });
    },
    () => {
      if (cache.get(sourceId)?.promise === promise) cache.delete(sourceId);
    },
  );

  return promise;
}
