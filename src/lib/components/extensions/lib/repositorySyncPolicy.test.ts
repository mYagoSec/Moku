import { test } from "node:test";
import assert from "node:assert/strict";
import { REPOSITORY_AUTO_SYNC_MAX_AGE_MS, shouldAutoSyncRepositories } from "#lib/components/extensions/lib/repositorySyncPolicy.ts";

const now = Date.UTC(2026, 11, 24, 12, 0, 0);
const syncedAt = (ageMs: number) => new Date(now - ageMs).toISOString();

test("does not refresh when no repositories are configured", () => {
  assert.equal(shouldAutoSyncRepositories([], now), false);
});

test("keeps recently synced repository indexes fresh for six hours", () => {
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: syncedAt(5 * 60 * 60 * 1000) }], now), false);
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: syncedAt(REPOSITORY_AUTO_SYNC_MAX_AGE_MS - 1) }], now), false);
});

test("refreshes when a repository reaches the six-hour freshness limit", () => {
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: syncedAt(REPOSITORY_AUTO_SYNC_MAX_AGE_MS) }], now), true);
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: syncedAt(REPOSITORY_AUTO_SYNC_MAX_AGE_MS + 1) }], now), true);
});

test("refreshes when any configured repository has a missing or invalid timestamp", () => {
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: null }], now), true);
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: "" }], now), true);
  assert.equal(shouldAutoSyncRepositories([{ lastSyncedAt: "not-a-date" }], now), true);
});

test("refreshes when one repository is stale even if the others are recent", () => {
  assert.equal(shouldAutoSyncRepositories([
    { lastSyncedAt: syncedAt(60 * 60 * 1000) },
    { lastSyncedAt: syncedAt(7 * 60 * 60 * 1000) },
  ], now), true);
});

test("treats future sync timestamps as untrustworthy and refreshes them", () => {
  assert.equal(shouldAutoSyncRepositories([
    { lastSyncedAt: new Date(now + 60_000).toISOString() },
  ], now), true);
});
