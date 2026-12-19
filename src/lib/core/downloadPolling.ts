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
