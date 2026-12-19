import { test } from "node:test";
import assert from "node:assert/strict";
import { hasActiveDownloadWork, hasPendingDownloadWork, hasAutoRetryWork, sameDownloaderStatus } from "#lib/core/downloadPolling.ts";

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
