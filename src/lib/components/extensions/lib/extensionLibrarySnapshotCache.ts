const SNAPSHOT_TTL_MS = 5_000;

interface CacheEntry<T> {
  promise: Promise<T>;
  expiresAt: number | null;
}

/**
 * Shares an in-flight extension-library read between the overview and a source
 * catalog. The short TTL avoids duplicate navigation-time reads; mutations
 * invalidate it, and every server URL is an independent cache key.
 */
export function createExtensionLibrarySnapshotCache<T>(
  ttlMs = SNAPSHOT_TTL_MS,
  now: () => number = Date.now,
) {
  const entries = new Map<string, CacheEntry<T>>();
  function load(key: string, fetcher: () => Promise<T>): Promise<T> {
    const existing = entries.get(key);
    if (existing && (existing.expiresAt === null || now() < existing.expiresAt)) return existing.promise;
    const entry: CacheEntry<T> = { promise: Promise.resolve(undefined as T), expiresAt: null };
    const request = Promise.resolve().then(fetcher).then((value) => {
      if (entries.get(key) === entry) entry.expiresAt = now() + ttlMs;
      return value;
    }).catch((error: unknown) => {
      if (entries.get(key) === entry) entries.delete(key);
      throw error;
    });
    entry.promise = request;
    entries.set(key, entry);
    return request;
  }
  function invalidate(key: string): void { entries.delete(key); }
  return { load, invalidate };
}
