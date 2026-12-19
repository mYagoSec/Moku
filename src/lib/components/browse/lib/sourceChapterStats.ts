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
