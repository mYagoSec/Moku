export interface SearchSourceChapterStats {
  extensionId: string | null;
  externalId: string;
  chapterCount: number;
  chaptersSyncedAt: string | null;
}

export interface SyncedSourceChapterStats {
  chapterCount: number;
  chaptersSyncedAt: string;
}

/**
 * Returns the known sync state for an exact source identity.
 * undefined means the server did not return that source (legacy/partial response);
 * null means the source is present but has never been synchronized.
 */
export function findSourceChapterSyncTimestamp(
  sources: readonly SearchSourceChapterStats[] | null | undefined,
  extensionId: string | null | undefined,
  externalId: string | null | undefined,
): string | null | undefined {
  if (!extensionId || !externalId) return undefined;
  const source = sources?.find((item) =>
    item.extensionId === extensionId && item.externalId === externalId
  );
  return source ? source.chaptersSyncedAt : undefined;
}

/**
 * Only trust counts from the exact source entry whose inventory is marked synced.
 * A database count of zero for an unsynced source is not a real "0 chapters" result.
 */
export function findSyncedSourceChapterStats(
  sources: readonly SearchSourceChapterStats[] | null | undefined,
  extensionId: string,
  externalId: string,
): SyncedSourceChapterStats | null {
  const source = sources?.find((item) =>
    item.extensionId === extensionId && item.externalId === externalId
  );
  if (!source || !source.chaptersSyncedAt) return null;

  const chapterCount = Number.isFinite(source.chapterCount)
    ? Math.max(0, Math.trunc(source.chapterCount))
    : 0;

  return {
    chapterCount,
    chaptersSyncedAt: source.chaptersSyncedAt,
  };
}
