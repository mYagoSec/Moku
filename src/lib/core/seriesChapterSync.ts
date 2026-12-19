export type ChapterSyncMode = 'never' | 'if-empty' | 'force'

/**
 * Controls remote chapter synchronization independently from refreshing the
 * locally stored inventory. Routine page opens only fetch remotely when no
 * inventory exists; explicit refresh/retry can force a source request.
 */
export function shouldSyncRemoteChapterInventory(mode: ChapterSyncMode, storedChapterCount: number): boolean {
  if (mode === 'force') return true
  return mode === 'if-empty' && storedChapterCount <= 0
}
