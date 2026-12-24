export const REPOSITORY_AUTO_SYNC_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export interface RepositorySyncTimestamp {
  readonly lastSyncedAt: string | null;
}

/**
 * Automatically refresh repository indexes only when the Extensions screen is
 * opened and at least one configured repository has no trustworthy recent sync.
 */
export function shouldAutoSyncRepositories(
  repositories: readonly RepositorySyncTimestamp[],
  now = Date.now(),
  maxAgeMs = REPOSITORY_AUTO_SYNC_MAX_AGE_MS,
): boolean {
  if (repositories.length === 0) return false;

  return repositories.some(({ lastSyncedAt }) => {
    if (typeof lastSyncedAt !== "string" || lastSyncedAt.trim() === "") return true;
    const syncedAt = Date.parse(lastSyncedAt);
    if (!Number.isFinite(syncedAt) || syncedAt > now) return true;
    return now - syncedAt >= maxAgeMs;
  });
}
