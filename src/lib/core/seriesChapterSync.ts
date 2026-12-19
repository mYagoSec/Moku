export type ChapterSyncMode = 'never' | 'if-empty' | 'force'

/**
 * Controls remote chapter synchronization independently from refreshing the
 * locally stored inventory. Routine page opens only fetch remotely when no
 * inventory exists; explicit refresh/retry can force a source request.
 */
export function shouldSyncRemoteChapterInventory(
  mode: ChapterSyncMode,
  storedChapterCount: number,
  chaptersSyncedAt?: string | null,
): boolean {
  if (mode === 'force') return true
  if (mode !== 'if-empty') return false

  // A known source timestamp is more authoritative than the local list length.
  // A synced zero-chapter inventory is valid; null means we can sync without
  // first querying the local chapter list; undefined is an older server response.
  if (chaptersSyncedAt !== undefined) return chaptersSyncedAt === null
  return storedChapterCount <= 0
}
