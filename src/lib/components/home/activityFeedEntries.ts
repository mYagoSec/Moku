/** Return the first session for each manga, stopping as soon as the UI limit is filled. */
export function firstUniqueMangaSessions<T extends { mangaId: string }>(
  sessions: readonly T[],
  limit = 5,
): T[] {
  const maxItems = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 5;
  if (maxItems === 0) return [];

  const seen = new Set<string>();
  const result: T[] = [];
  for (const session of sessions) {
    if (seen.has(session.mangaId)) continue;
    seen.add(session.mangaId);
    result.push(session);
    if (result.length >= maxItems) break;
  }
  return result;
}
