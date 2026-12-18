import type { Manga, Source } from "#lib/types/index.ts";
import type { SourceMigrationCandidate } from "#lib/components/extensions/lib/sourceMigrationCandidates.ts";

export type SourceMigrationDraftPhase = "pick-target" | "review";

export interface SourceMigrationDraftEntry {
  mediaId: string;
  options: SourceMigrationCandidate[];
  selectedSourceId: string | null;
  selectedExternalId: string | null;
  manualSelection: boolean;
  excluded: boolean;
}

export interface SourceMigrationDraft {
  version: 1;
  sourceId: string;
  mangaIds: string[];
  phase: SourceMigrationDraftPhase;
  selectedTargetIds: string[];
  selectedLang: string;
  completedTaskKeys: string[];
  entries: SourceMigrationDraftEntry[];
}

export interface SourceMigrationChapterSnapshot {
  id: string;
  number: number | null;
}

/** In-memory handoff used to reattach to the same server job after closing the modal. */
export interface SourceMigrationReviewedItem {
  mediaId: string;
  toExtensionId: string;
  toExternalId: string;
}

export interface SourceMigrationJobResume {
  version: 1;
  sourceId: string;
  mangaIds: string[];
  jobId: string | null;
  previousJobId: string | null;
  reviewedItems: SourceMigrationReviewedItem[];
  reviewDraft: SourceMigrationDraft;
  carriedMediaIds: string[];
  oldChaptersByMediaId: Record<string, SourceMigrationChapterSnapshot[]>;
}

function hasExactMangaIdSet(expectedIds: readonly string[], storedIds: readonly string[]): boolean {
  const expected = [...new Set(expectedIds)].sort();
  const stored = [...new Set(storedIds)].sort();
  return expected.length === expectedIds.length && stored.length === storedIds.length &&
    expected.length === stored.length && expected.every((id, index) => id === stored[index]);
}

function hasUniqueMangaIdSubset(allowedIds: readonly string[], selectedIds: readonly string[]): boolean {
  const allowed = new Set(allowedIds);
  const seen = new Set<string>();
  return selectedIds.length > 0 && selectedIds.every(id => {
    if (!id || !allowed.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function isSourceMigrationJobResumeFor(
  resume: SourceMigrationJobResume | null | undefined,
  sourceId: string,
  mangaIds: readonly string[],
): resume is SourceMigrationJobResume {
  if (!resume || resume.version !== 1 || resume.sourceId !== sourceId ||
    (resume.jobId !== null && (typeof resume.jobId !== "string" || !resume.jobId)) ||
    (resume.previousJobId !== null && (typeof resume.previousJobId !== "string" || !resume.previousJobId)) ||
    !hasExactMangaIdSet(mangaIds, resume.mangaIds) ||
    !Array.isArray(resume.reviewedItems) ||
    !resume.reviewedItems.every(item => !!item && typeof item.mediaId === "string") ||
    !hasUniqueMangaIdSubset(resume.mangaIds, resume.reviewedItems.map(item => item.mediaId)) ||
    !isSourceMigrationDraftFor(resume.reviewDraft, sourceId, resume.mangaIds) ||
    !resume.carriedMediaIds.every(id => resume.mangaIds.includes(id)) ||
    !Object.keys(resume.oldChaptersByMediaId).every(id => resume.mangaIds.includes(id))) return false;

  return resume.reviewedItems.every(item =>
    typeof item.toExtensionId === "string" && item.toExtensionId.length > 0 &&
    typeof item.toExternalId === "string" && item.toExternalId.length > 0,
  );
}

export function sourceMigrationJobMatchesResume(
  jobItems: readonly { mediaId: string; toExtensionId: string; toExternalId: string }[],
  resume: SourceMigrationJobResume,
): boolean {
  return jobItems.length === resume.reviewedItems.length &&
    jobItems.every((item, index) => {
      const expected = resume.reviewedItems[index];
      return item.mediaId === expected.mediaId &&
        item.toExtensionId === expected.toExtensionId &&
        item.toExternalId === expected.toExternalId;
    });
}

export function sourceMigrationTaskKey(mediaId: string, sourceId: string): string {
  return JSON.stringify([mediaId, sourceId]);
}

export function isSourceMigrationJobForGroup(
  jobMediaIds: readonly string[],
  sourceId: string,
  group: readonly { id: string; source: { id: string } | null }[],
): boolean {
  if (!sourceId || !jobMediaIds.length || !group.length) return false;

  const groupIds = new Set<string>();
  for (const item of group) {
    if (item.source?.id !== sourceId || groupIds.has(item.id)) return false;
    groupIds.add(item.id);
  }

  const jobIds = new Set(jobMediaIds);
  return jobIds.size === jobMediaIds.length && [...jobIds].every(id => groupIds.has(id));
}

/**
 * Tracks bookmark/preference carryover separately from the server's migration state.
 * Only completed operations are persisted; an in-flight or failed attempt is retried
 * when the modal is reopened.
 */
export interface SourceMigrationCarryoverTracker {
  begin(mediaId: string): boolean;
  complete(mediaId: string): void;
  snapshot(): string[];
}

export function createSourceMigrationCarryoverTracker(
  completedMediaIds: readonly string[] = [],
): SourceMigrationCarryoverTracker {
  const completed = new Set(completedMediaIds);
  const attempted = new Set(completedMediaIds);

  return {
    begin(mediaId) {
      if (!mediaId || attempted.has(mediaId)) return false;
      attempted.add(mediaId);
      return true;
    },
    complete(mediaId) {
      if (attempted.has(mediaId)) completed.add(mediaId);
    },
    snapshot() {
      return [...completed];
    },
  };
}

/** A legacy client-side batch cannot be resumed after its modal is unmounted. */
export function canCloseSourceMigration(
  phase: SourceMigrationDraftPhase | "migrating" | "done",
  serverRun: boolean,
): boolean {
  return phase !== "migrating" || serverRun;
}

export function isSourceMigrationDraftFor(
  draft: SourceMigrationDraft | null | undefined,
  sourceId: string,
  mangaIds: readonly string[],
): draft is SourceMigrationDraft {
  return !!draft && draft.version === 1 && draft.sourceId === sourceId &&
    hasExactMangaIdSet(mangaIds, draft.mangaIds);
}

/** Drops removed destinations and all candidate/progress references tied to them. */
export function revalidateSourceMigrationDraft(
  draft: SourceMigrationDraft,
  installedSources: readonly Source[],
): SourceMigrationDraft {
  const installedById = new Map(installedSources.map(source => [source.id, source]));
  const selectedTargetIds = draft.selectedTargetIds.filter(id => installedById.has(id));
  const selectedIds = new Set(selectedTargetIds);
  const allowedTaskKeys = new Set(
    draft.mangaIds.flatMap(mediaId => selectedTargetIds.map(sourceId => sourceMigrationTaskKey(mediaId, sourceId))),
  );
  const completedTaskKeys = draft.completedTaskKeys.filter(key => allowedTaskKeys.has(key));
  const entries = draft.entries.map(entry => {
    const options = entry.options
      .filter(option => selectedIds.has(option.source.id) && installedById.has(option.source.id))
      .map(option => ({
        ...option,
        manga: { ...option.manga } as Manga,
        source: installedById.get(option.source.id)!,
      }));
    const selected = entry.selectedSourceId && entry.selectedExternalId
      ? options.find(option =>
          option.source.id === entry.selectedSourceId &&
          option.manga.sourceEntryId === entry.selectedExternalId,
        )
      : undefined;
    return {
      ...entry,
      options,
      selectedSourceId: selected?.source.id ?? null,
      selectedExternalId: selected?.manga.sourceEntryId ?? null,
      manualSelection: !!entry.manualSelection && !!selected,
    };
  });
  return {
    ...draft,
    mangaIds: [...draft.mangaIds],
    selectedTargetIds,
    completedTaskKeys,
    entries,
  };
}
