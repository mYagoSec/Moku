export interface StripAppendIdentity {
  generation: number;
  mediaId: string | null;
  activeChapterId: string | null;
  lastChunkId: string | null;
  nextChapterId: string | null;
}

/** A fetched strip chunk can be committed only while its reader/list position is still current. */
export function isStripAppendCurrent(
  requested: StripAppendIdentity,
  current: StripAppendIdentity,
): boolean {
  return requested.generation === current.generation &&
    requested.mediaId !== null &&
    requested.mediaId === current.mediaId &&
    requested.activeChapterId !== null &&
    requested.activeChapterId === current.activeChapterId &&
    requested.lastChunkId !== null &&
    requested.lastChunkId === current.lastChunkId &&
    requested.nextChapterId !== null &&
    requested.nextChapterId === current.nextChapterId;
}
