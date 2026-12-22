import type { Manga, Source } from "#lib/types/index.ts";

export interface KeywordSearchRow {
  source: Source;
  mangas: Manga[];
  loading: boolean;
  error: string | null;
  page: number;
  hasMore: boolean;
}

export interface KeywordSearchSnapshot {
  query: string;
  localQuery: string;
  results: KeywordSearchRow[];
  showAdvanced: boolean;
  selectedLangs: string[];
  renderCount: number;
  /** Per-source rail expansion; renderCount remains the fallback for older snapshots. */
  renderCounts?: [string, number][];
  scrollTop: number;
}

const DEFAULT_SCOPE = "global";
const MAX_SNAPSHOTS = 8;
const savedSnapshots = new Map<string, KeywordSearchSnapshot>();

function normalizedScope(scope?: string): string {
  return scope?.trim() || DEFAULT_SCOPE;
}

function cloneSnapshot(snapshot: KeywordSearchSnapshot): KeywordSearchSnapshot {
  return {
    ...snapshot,
    selectedLangs: [...snapshot.selectedLangs],
    renderCounts: snapshot.renderCounts?.map(([sourceId, count]) => [sourceId, count]),
    results: snapshot.results.map((row) => ({ ...row, mangas: [...row.mangas] })),
  };
}

/** Keep keyword-search navigation state separately for normal and migration searches. */
export function saveKeywordSearchSnapshot(snapshot: KeywordSearchSnapshot, scope = DEFAULT_SCOPE): void {
  const key = normalizedScope(scope);
  const normalizedQuery = snapshot.query.trim();
  if (!normalizedQuery || snapshot.localQuery.trim() !== normalizedQuery) {
    savedSnapshots.delete(key);
    return;
  }

  savedSnapshots.delete(key);
  savedSnapshots.set(key, cloneSnapshot({ ...snapshot, query: normalizedQuery }));
  while (savedSnapshots.size > MAX_SNAPSHOTS) {
    const oldest = savedSnapshots.keys().next().value;
    if (oldest === undefined) break;
    savedSnapshots.delete(oldest);
  }
}

/** Return a defensive copy only for the query and search scope that were captured. */
export function readKeywordSearchSnapshot(query: string, scope = DEFAULT_SCOPE): KeywordSearchSnapshot | null {
  const key = normalizedScope(scope);
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return null;
  const saved = savedSnapshots.get(key);
  if (!saved) return null;
  if (saved.query !== normalizedQuery) {
    savedSnapshots.delete(key);
    return null;
  }

  savedSnapshots.delete(key);
  savedSnapshots.set(key, saved);
  return cloneSnapshot(saved);
}

export function clearKeywordSearchSnapshot(scope?: string): void {
  if (scope === undefined) savedSnapshots.clear();
  else savedSnapshots.delete(normalizedScope(scope));
}

/** A stable, isolated in-memory snapshot key for one source-to-source migration. */
export function migrationSearchScope(identity: {
  sourceMediaId: string;
  sourceExtensionId: string;
  sourceEntryId: string;
}): string {
  return [
    "migration",
    identity.sourceMediaId,
    identity.sourceExtensionId,
    identity.sourceEntryId,
  ].map((part) => encodeURIComponent(part)).join(":");
}

/** A stable snapshot key for each original title in a source-library batch migration. */
export function batchMigrationSearchScope(sourceId: string, mediaId: string): string {
  return ["migration-batch", sourceId, mediaId].map(part => encodeURIComponent(part)).join(":");
}
