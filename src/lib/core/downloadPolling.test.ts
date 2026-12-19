import { test } from "node:test";
import assert from "node:assert/strict";
import { hasActiveDownloadWork, hasPendingDownloadWork, hasAutoRetryWork, sameDownloaderStatus, downloadPollInterval, shouldRefreshStorageInfo } from "#lib/core/downloadPolling.ts";

function status(isRunning: boolean, queuedCount: number, downloadingCount: number) {
  return { isRunning, queuedCount, downloadingCount };
}

test("an enabled downloader with an empty queue is idle", () => {
  const current = status(true, 0, 0);
  assert.equal(hasActiveDownloadWork(current), false);
  assert.equal(hasPendingDownloadWork(current), false);
});

test("queued work is active only when the downloader is enabled", () => {
  const paused = status(false, 3, 0);
  const running = status(true, 3, 0);
  assert.equal(hasPendingDownloadWork(paused), true);
  assert.equal(hasActiveDownloadWork(paused), false);
  assert.equal(hasActiveDownloadWork(running), true);
});

test("an in-flight download remains active while the queue is being paused", () => {
  const current = status(false, 1, 1);
  assert.equal(hasPendingDownloadWork(current), true);
  assert.equal(hasActiveDownloadWork(current), true);
});

test("failed downloads are tracked in the background only when auto-retry is enabled", () => {
  const failed = { failedCount: 2 };
  assert.equal(hasAutoRetryWork(failed, false), false);
  assert.equal(hasAutoRetryWork(failed, true), true);
  assert.equal(hasAutoRetryWork({ failedCount: 0 }, true), false);
});

test("unchanged downloader status snapshots compare equal", () => {
  const current = { isRunning: true, queuedCount: 0, downloadingCount: 0, failedCount: 0 };
  assert.equal(sameDownloaderStatus(current, { ...current }), true);
  assert.equal(sameDownloaderStatus(null, current), false);
  assert.equal(sameDownloaderStatus(current, { ...current, failedCount: 1 }), false);
});


test("an open but idle downloads drawer uses a moderate polling interval", () => {
  assert.equal(downloadPollInterval(false, false, true), 10_000);
  assert.equal(downloadPollInterval(false, true, true), 1_500);
  assert.equal(downloadPollInterval(false, false, false), 30_000);
  assert.equal(downloadPollInterval(true, false, true), 30_000);
});


test("storage capacity refreshes on path changes and is otherwise throttled", () => {
  assert.equal(shouldRefreshStorageInfo("", 0, "E:\\Downloads", 1_000, 10_000), true);
  assert.equal(shouldRefreshStorageInfo("E:\\Downloads", 1_000, "E:\\Downloads", 10_999, 10_000), false);
  assert.equal(shouldRefreshStorageInfo("E:\\Downloads", 1_000, "E:\\Downloads", 11_000, 10_000), true);
  assert.equal(shouldRefreshStorageInfo("E:\\Downloads", 1_000, "F:\\Downloads", 1_001, 10_000), true);
  assert.equal(shouldRefreshStorageInfo("E:\\Downloads", 1_000, "", 1_001, 10_000), false);
});
