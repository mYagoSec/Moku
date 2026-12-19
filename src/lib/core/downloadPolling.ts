import type { DownloaderStatus } from "#lib/server-adapters/types.ts";

/**
 * True only while queued work can actually progress or a download is in flight.
 * DownloaderStatus.isRunning means "not paused", not "currently downloading".
 */
export function hasActiveDownloadWork(
  status: Pick<DownloaderStatus, "isRunning" | "queuedCount" | "downloadingCount">,
): boolean {
  return status.downloadingCount > 0 || (status.isRunning && status.queuedCount > 0);
}

export function hasPendingDownloadWork(
  status: Pick<DownloaderStatus, "queuedCount" | "downloadingCount">,
): boolean {
  return status.queuedCount > 0 || status.downloadingCount > 0;
}
export function hasAutoRetryWork(
  status: Pick<DownloaderStatus, "failedCount">,
  autoRetryEnabled: boolean,
): boolean {
  return autoRetryEnabled && status.failedCount > 0;
}

export function sameDownloaderStatus(
  previous: Pick<DownloaderStatus, "isRunning" | "queuedCount" | "downloadingCount" | "failedCount"> | null,
  next: Pick<DownloaderStatus, "isRunning" | "queuedCount" | "downloadingCount" | "failedCount">,
): boolean {
  return previous !== null &&
    previous.isRunning === next.isRunning &&
    previous.queuedCount === next.queuedCount &&
    previous.downloadingCount === next.downloadingCount &&
    previous.failedCount === next.failedCount;
}


/** Poll the drawer more often while visible, without treating visibility as active work. */
export function downloadPollInterval(hidden: boolean, active: boolean, drawerOpen: boolean): number {
  if (hidden) return 30_000;
  if (active) return 1_500;
  if (drawerOpen) return 10_000;
  return 30_000;
}


/** Resolve the configured path or a stable key for the backend's default DownloadsDir. */
export function storagePathKey(path: string | null | undefined): string {
  return path?.trim() || "\u0000server-default-downloads";
}

/** Refresh disk capacity immediately for a new path, then at most once per interval. */
export function shouldRefreshStorageInfo(
  previousPath: string,
  previousAt: number,
  nextPath: string,
  now: number,
  intervalMs: number,
): boolean {
  if (!nextPath) return false;
  return previousPath !== nextPath || previousAt === 0 || now - previousAt >= intervalMs;
}
