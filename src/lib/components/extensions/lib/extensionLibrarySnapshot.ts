import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
import { baseUrl } from "#lib/server-adapters/tsunagu/gql.ts";
import type { ExtensionLibraryEntry } from "#lib/server-adapters/types.ts";
import { createExtensionLibrarySnapshotCache } from "./extensionLibrarySnapshotCache.ts";

const snapshotCache = createExtensionLibrarySnapshotCache<ExtensionLibraryEntry[]>();
export function loadExtensionLibrarySnapshot(): Promise<ExtensionLibraryEntry[]> {
  const server = baseUrl();
  return snapshotCache.load(server, () => tsunagu.extensionLibrary());
}
export function invalidateExtensionLibrarySnapshot(): void {
  snapshotCache.invalidate(baseUrl());
}
