/**
 * Small Map-backed LRU helpers. Reads refresh recency; writes replace old
 * values and evict only the least-recently-used entry when over capacity.
 */
export function getLru<K, V>(map: Map<K, V>, key: K): V | undefined {
  if (!map.has(key)) return undefined;
  const value = map.get(key);
  map.delete(key);
  map.set(key, value as V);
  return value;
}

export function setLru<K, V>(map: Map<K, V>, key: K, value: V, maxEntries: number): void {
  const limit = Math.max(0, Math.floor(Number.isFinite(maxEntries) ? maxEntries : 0));
  if (limit === 0) return;
  map.delete(key);
  map.set(key, value);
  while (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}
