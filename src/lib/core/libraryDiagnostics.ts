import type { DuplicatePair, DuplicateMediaSummary, MediaSource } from "#lib/server-adapters/types.ts";
import type { Manga } from "#lib/types/index.ts";

export interface DuplicateGroup {
  id: string;
  entries: DuplicateMediaSummary[];
  pairs: DuplicatePair[];
}

export function groupDuplicatePairs(pairs: DuplicatePair[]): DuplicateGroup[] {
  if (!pairs.length) return [];

  const parent = new Map<string, string>();
  const media = new Map<string, DuplicateMediaSummary>();

  function find(id: string): string {
    const current = parent.get(id);
    if (current == null) {
      parent.set(id, id);
      return id;
    }
    if (current === id) return id;
    const root = find(current);
    parent.set(id, root);
    return root;
  }

  function join(a: string, b: string): void {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootB, rootA);
  }

  for (const pair of pairs) {
    if (pair.a.id === pair.b.id) continue;
    media.set(pair.a.id, pair.a);
    media.set(pair.b.id, pair.b);
    join(pair.a.id, pair.b.id);
  }

  const groups = new Map<string, DuplicateGroup>();
  for (const pair of pairs) {
    if (pair.a.id === pair.b.id) continue;
    const root = find(pair.a.id);
    let group = groups.get(root);
    if (!group) {
      group = { id: root, entries: [], pairs: [] };
      groups.set(root, group);
    }
    group.pairs.push(pair);
  }

  for (const group of groups.values()) {
    const ids = new Set(group.pairs.flatMap(pair => [pair.a.id, pair.b.id]));
    group.entries = [...ids]
      .map(id => media.get(id))
      .filter((entry): entry is DuplicateMediaSummary => !!entry)
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  return [...groups.values()].sort((a, b) => {
    const aCertain = a.pairs.filter(pair => pair.certain).length;
    const bCertain = b.pairs.filter(pair => pair.certain).length;
    return bCertain - aCertain || b.pairs.length - a.pairs.length ||
      (a.entries[0]?.title ?? "").localeCompare(b.entries[0]?.title ?? "");
  });
}

export function hasLibraryCover(input: {
  thumbnailUrl?: string | null;
  metadataCoverUrl?: string | null;
  overrideUrl?: string | null;
}): boolean {
  return [input.overrideUrl, input.thumbnailUrl, input.metadataCoverUrl]
    .some(value => typeof value === "string" && value.trim().length > 0);
}


export interface ChapterGapScanTarget {
  id: string;
  scanKey: string;
  title: string;
  /** ID or package name accepted by Tsunagu's resolveMedia resolver. */
  extensionId: string;
  sourceEntryId: string;
  sourceName: string | null;
  isAlternative: boolean;
}

export interface ChapterGapDiagnostic extends ChapterGapScanTarget {
  chapterCount: number | null;
  missingChapterCount: number;
}

/** Only in-library entries with a still-present original source can be scanned. */
export function buildChapterGapScanTargets(entries: readonly Manga[]): ChapterGapScanTarget[] {
  return entries
    .filter((entry) =>
      entry.inLibrary &&
      typeof entry.extensionId === "string" && entry.extensionId.trim().length > 0 &&
      typeof entry.sourceEntryId === "string" && entry.sourceEntryId.trim().length > 0 &&
      !entry.extensionRemovedAt,
    )
    .map((entry) => ({
      id: entry.id,
      scanKey: `primary:${entry.extensionId}:${entry.sourceEntryId}`,
      title: entry.title,
      extensionId: entry.extensionId!,
      sourceEntryId: entry.sourceEntryId!,
      sourceName: entry.sourceName ?? entry.source?.displayName ?? null,
      isAlternative: false,
    }));
}

/** Unknown or complete sequences are intentionally omitted from the findings list. */
export function createChapterGapDiagnostic(
  target: ChapterGapScanTarget,
  missingChapterCount: number | null,
  chapterCount: number | null,
): ChapterGapDiagnostic | null {
  if (missingChapterCount === null || !Number.isFinite(missingChapterCount) || missingChapterCount <= 0) return null;
  return {
    ...target,
    chapterCount: chapterCount !== null && Number.isFinite(chapterCount) ? Math.max(0, Math.trunc(chapterCount)) : null,
    missingChapterCount: Math.trunc(missingChapterCount),
  };
}


/**
 * Build scan targets from installed extension sources already attached to a
 * title. When the primary source failed, exclude it so the same request is not
 * retried as a fallback. Priority preserves Tsunagu's configured fallback order.
 */
export function buildAlternativeChapterGapScanTargets(
  entry: Manga,
  sources: readonly MediaSource[],
  excludeActive = false,
): ChapterGapScanTarget[] {
  const seen = new Set<string>();
  return [...sources]
    .filter((source) =>
      source.kind === "extension" &&
      source.available &&
      (!excludeActive || !source.active) &&
      source.packageName.trim().length > 0 &&
      source.externalId.trim().length > 0 &&
      !source.extensionRemovedAt,
    )
    .sort((a, b) => a.priority - b.priority || a.extensionName.localeCompare(b.extensionName))
    .filter((source) => {
      const identity = `${source.packageName}\u0000${source.externalId}`;
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    })
    .map((source) => ({
      id: entry.id,
      scanKey: `alternative:${source.id}:${source.packageName}:${source.externalId}`,
      title: entry.title,
      // packageName is stable even when the old extension database ID is gone.
      extensionId: source.packageName,
      sourceEntryId: source.externalId,
      sourceName: source.extensionName || source.title,
      isAlternative: true,
    }));
}
