import type { Manga, Source } from "#lib/types/index.ts";

export const MAX_SOURCE_MIGRATION_SEARCH_PAGES = 3;
export const MAX_CONCURRENT_SOURCE_MIGRATION_SEARCH_SOURCES = 4;

/** Groups tasks by source while preserving source order and each source's task order. */
export function groupSourceMigrationSearchTasks<T extends { source: Pick<Source, "id"> }>(
  tasks: readonly T[],
): Array<{ sourceId: string; tasks: T[] }> {
  const groups = new Map<string, T[]>();
  for (const task of tasks) {
    const queue = groups.get(task.source.id);
    if (queue) queue.push(task);
    else groups.set(task.source.id, [task]);
  }
  return [...groups].map(([sourceId, sourceTasks]) => ({ sourceId, tasks: sourceTasks }));
}

export function shouldFetchNextSourceMigrationPage(
  currentPage: number,
  hasNextPage: boolean,
  maxPages = MAX_SOURCE_MIGRATION_SEARCH_PAGES,
): boolean {
  if (!hasNextPage || !Number.isInteger(currentPage) || currentPage < 1) return false;
  const pageLimit = Number.isFinite(maxPages) ? Math.max(1, Math.floor(maxPages)) : MAX_SOURCE_MIGRATION_SEARCH_PAGES;
  return currentPage < pageLimit;
}

export interface SourceMigrationCandidate {
  manga: Manga;
  similarity: number;
  source: Source;
}

/**
 * Merge search results from several target extensions without collapsing
 * identical external IDs from different sources. Keep a useful number of
 * alternatives per source so one extension cannot crowd out the others.
 */
export function mergeSourceMigrationCandidates(
  existing: readonly SourceMigrationCandidate[],
  incoming: readonly SourceMigrationCandidate[],
  perSourceLimit = 6,
  totalLimit = 24,
): SourceMigrationCandidate[] {
  const bestByIdentity = new Map<string, SourceMigrationCandidate>();
  for (const candidate of [...existing, ...incoming]) {
    if (!Number.isFinite(candidate.similarity)) continue;
    const identity = `${candidate.source.id}\u0000${candidate.manga.sourceEntryId ?? candidate.manga.id}`;
    const current = bestByIdentity.get(identity);
    if (!current || candidate.similarity > current.similarity) bestByIdentity.set(identity, candidate);
  }

  const ordered = [...bestByIdentity.values()].sort((a, b) =>
    b.similarity - a.similarity ||
    a.manga.title.localeCompare(b.manga.title) ||
    a.source.displayName.localeCompare(b.source.displayName),
  );
  const perSource = new Map<string, number>();
  const selected: SourceMigrationCandidate[] = [];
  for (const candidate of ordered) {
    const count = perSource.get(candidate.source.id) ?? 0;
    if (count >= Math.max(1, perSourceLimit)) continue;
    perSource.set(candidate.source.id, count + 1);
    selected.push(candidate);
    if (selected.length >= Math.max(1, totalLimit)) break;
  }
  return selected;
}

export function preferredSourceMigrationCandidate(
  candidates: readonly SourceMigrationCandidate[],
  minimumSimilarity = 0.3,
): SourceMigrationCandidate | null {
  const best = [...candidates].sort((a, b) => b.similarity - a.similarity)[0];
  return best && best.similarity > minimumSimilarity ? best : null;
}
