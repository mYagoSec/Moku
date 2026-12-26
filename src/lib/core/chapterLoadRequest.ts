import type { ChapterSyncMode } from "./seriesChapterSync.ts";

export interface ChapterLoadRequest {
  force: boolean;
  syncMode: ChapterSyncMode;
  chaptersSyncedAt?: string | null;
  sourceSignature?: string;


/**
 * Only identical chapter requests are safe to share. A local-only read must not
 * absorb a later source sync, and an ordinary read must not absorb a forced
 * refresh.
 */
export function sameChapterLoadRequest(
  left: ChapterLoadRequest,
  right: ChapterLoadRequest,
): boolean {
  return left.force === right.force
    && left.syncMode === right.syncMode
    && left.chaptersSyncedAt === right.chaptersSyncedAt
    && left.sourceSignature === right.sourceSignature;
}
