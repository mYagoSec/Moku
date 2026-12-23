export type InstalledExtensionMutation = "install" | "update" | "uninstall";

export interface InstalledExtensionRecord {
  /** GraphQL extension ID: local row ID, optionally suffixed with @sourceId for a language variant. */
  id: string;
}

export function extensionRowID(extensionID: string): string {
  return extensionID.split("@", 1)[0];
}

export function applyInstalledExtensionChange<T extends InstalledExtensionRecord>(
  current: readonly T[],
  changed: T,
  operation: InstalledExtensionMutation,
): T[] {
  const changedRowID = extensionRowID(changed.id);
  if (!changedRowID) return [...current];

  if (operation === "uninstall") {
    // Removing one local extension row removes its language variants, not another
    // repository's extension that happens to declare the same package name.
    return current.filter((extension) => extensionRowID(extension.id) !== changedRowID);
  }

  const firstIndex = current.findIndex((extension) => extensionRowID(extension.id) === changedRowID);
  if (firstIndex < 0) return [...current, changed];

  // Mutation resolvers return the canonical extension row, while the installed
  // catalog may contain one item per language variant (rowID@sourceID). Replace
  // that row's variant group with the confirmed canonical result. The caller's
  // normal refresh repopulates the current variants after the mutation.
  const next = current.filter((extension) => extensionRowID(extension.id) !== changedRowID);
  next.splice(Math.min(firstIndex, next.length), 0, changed);
  return next;
}

/**
 * A small shared cache for the installed-extension catalog.
 * Concurrent readers share one request; a mutation invalidates older in-flight
 * responses so stale network data cannot overwrite a newer server-confirmed state.
 */
export function createInstalledExtensionsCache<T extends InstalledExtensionRecord>(
  fetcher: () => Promise<T[]>,
  ttlMs = 30_000,
  now: () => number = Date.now,
) {
  let snapshot: T[] | null = null;
  let expiresAt = 0;
  let generation = 0;
  let inFlight: Promise<T[]> | null = null;

  function invalidate(): void {
    generation++;
    snapshot = null;
    expiresAt = 0;
    inFlight = null;
  }

  function load(force = false): Promise<T[]> {
    if (force) invalidate();
    if (snapshot !== null && now() < expiresAt) return Promise.resolve(snapshot);
    if (inFlight) return inFlight;

    const requestGeneration = generation;
    let request: Promise<T[]>;
    request = fetcher().then(
      (items) => {
        if (requestGeneration !== generation) return load();
        snapshot = items;
        expiresAt = now() + ttlMs;
        return snapshot;
      },
      (error: unknown) => {
        if (requestGeneration !== generation) return load();
        throw error;
      },
    ).finally(() => {
      if (inFlight === request) inFlight = null;
    });

    inFlight = request;
    return request;
  }

  function applyMutation(changed: T, operation: InstalledExtensionMutation): T[] | null {
    // A mutation cannot make an expired catalog complete again; force the next caller to reload it.
    if (snapshot === null || now() >= expiresAt) {
      invalidate();
      return null;
    }

    generation++;
    inFlight = null;
    snapshot = applyInstalledExtensionChange(snapshot, changed, operation);
    expiresAt = now() + ttlMs;
    return snapshot;
  }

  return {
    load,
    invalidate,
    applyMutation,
    peek: () => snapshot,
    isFresh: () => snapshot !== null && now() < expiresAt,
    isLoading: () => inFlight !== null,
    updatedAt: () => snapshot === null ? 0 : expiresAt - ttlMs,
  };
}
