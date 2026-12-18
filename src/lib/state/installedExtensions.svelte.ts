import type { Extension } from "#lib/server-adapters/types.ts";
import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
import {
  createInstalledExtensionsCache,
  type InstalledExtensionMutation,
} from "#lib/core/installedExtensionsCache.ts";
import { startPerformanceSpan } from "#lib/core/performance/performanceMetrics.ts";

const cache = createInstalledExtensionsCache<Extension>(() => tsunagu.installedExtensions(), 30_000);

export const installedExtensionsState = $state({
  items: [] as Extension[],
  loaded: false,
  loading: false,
  error: null as string | null,
  updatedAt: 0,
});

export async function loadInstalledExtensions(force = false): Promise<Extension[]> {
  const cacheHit = !force && cache.isFresh();
  const finish = startPerformanceSpan("extensions.installed_catalog");

  if (cacheHit) {
    const cached = cache.peek() ?? [];
    installedExtensionsState.items = [...cached];
    installedExtensionsState.loaded = true;
    installedExtensionsState.updatedAt = cache.updatedAt();
    installedExtensionsState.error = null;
    finish("cache_hit");
    return cached;
  }

  installedExtensionsState.loading = true;
  installedExtensionsState.error = null;
  try {
    const loaded = await cache.load(force);
    const current = cache.peek() ?? loaded;
    installedExtensionsState.items = [...current];
    installedExtensionsState.loaded = true;
    installedExtensionsState.updatedAt = cache.updatedAt();
    finish("success");
    return current;
  } catch (error: unknown) {
    installedExtensionsState.error = String((error as Error)?.message ?? error);
    finish("error");
    throw error;
  } finally {
    if (!cache.isLoading()) installedExtensionsState.loading = false;
  }
}

/** Apply only a server-confirmed mutation; this also invalidates older in-flight responses. */
export function applyInstalledExtensionMutation(
  extension: Extension,
  operation: InstalledExtensionMutation,
): void {
  const updated = cache.applyMutation(extension, operation);
  if (updated) {
    installedExtensionsState.items = [...updated];
    installedExtensionsState.loaded = true;
    installedExtensionsState.updatedAt = cache.updatedAt();
    installedExtensionsState.error = null;
  } else {
    installedExtensionsState.loaded = false;
    installedExtensionsState.updatedAt = 0;
  }
  if (!cache.isLoading()) installedExtensionsState.loading = false;
}

export function peekInstalledExtensions(): Extension[] | null {
  const current = cache.peek();
  return current ? [...current] : null;
}

export function invalidateInstalledExtensions(): void {
  cache.invalidate();
  installedExtensionsState.loaded = false;
  installedExtensionsState.updatedAt = 0;
}
