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
  originSourceName?: string;
  originSourceIconUrl?: string;
  carriedMediaIds: string[];
  oldChaptersByMediaId: Record<string, SourceMigrationChapterSnapshot[]>;
}

function hasExactMangaIdSet(expectedIds: readonly string[], storedIds: readonly string[]): boolean {
  const expected = [...new Set(expectedIds)].sort();
  const stored = [...new Set(storedIds)].sort();
  return expected.length === expectedIds.length && stored.length === storedIds.length &&
    expected.length === stored.length && expected.every((id, index) => id === stored[index]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string");
}

function isSourceMigrationDraftShape(value: unknown): value is SourceMigrationDraft {
  if (!isRecord(value) || value.version !== 1 ||
    (value.phase !== "pick-target" && value.phase !== "review") ||
    typeof value.sourceId !== "string" || !value.sourceId ||
    !isStringArray(value.mangaIds) || !value.mangaIds.length ||
    new Set(value.mangaIds).size !== value.mangaIds.length ||
    !isStringArray(value.selectedTargetIds) ||
    new Set(value.selectedTargetIds).size !== value.selectedTargetIds.length ||
    typeof value.selectedLang !== "string" ||
    !isStringArray(value.completedTaskKeys) ||
    !Array.isArray(value.entries)) return false;

  const mediaIds = new Set(value.mangaIds);
  const seenEntries = new Set<string>();
  return value.entries.every(entry => {
    if (!isRecord(entry) || typeof entry.mediaId !== "string" ||
      !mediaIds.has(entry.mediaId) || seenEntries.has(entry.mediaId) ||
      !Array.isArray(entry.options) ||
      !(entry.selectedSourceId === null || typeof entry.selectedSourceId === "string") ||
      !(entry.selectedExternalId === null || typeof entry.selectedExternalId === "string") ||
      typeof entry.manualSelection !== "boolean" || typeof entry.excluded !== "boolean") return false;

    seenEntries.add(entry.mediaId);
    return entry.options.every(option => {
      if (!isRecord(option) || !isRecord(option.source) || !isRecord(option.manga)) return false;
      return typeof option.source.id === "string" &&
        typeof option.source.name === "string" &&
        typeof option.source.displayName === "string" &&
        typeof option.source.lang === "string" &&
        typeof option.source.iconUrl === "string" &&
        typeof option.manga.id === "string" &&
        typeof option.manga.title === "string" &&
        typeof option.manga.thumbnailUrl === "string" &&
        (option.manga.sourceEntryId === undefined || option.manga.sourceEntryId === null ||
          typeof option.manga.sourceEntryId === "string") &&
        typeof option.similarity === "number" && Number.isFinite(option.similarity);
    });
  });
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

function isChapterSnapshotRecord(value: unknown): value is SourceMigrationChapterSnapshot {
  return isRecord(value) && typeof value.id === "string" &&
    (value.number === null || (typeof value.number === "number" && Number.isFinite(value.number)));
}

function isValidSourceMigrationJobResume(
  resume: unknown,
): resume is SourceMigrationJobResume {
  if (!isRecord(resume)) return false;

  const sourceId = resume.sourceId;
  const jobId = resume.jobId;
  const previousJobId = resume.previousJobId;
  const mangaIdsValue = resume.mangaIds;
  const reviewedItemsValue = resume.reviewedItems;
  const reviewDraft = resume.reviewDraft;
  const carriedMediaIdsValue = resume.carriedMediaIds;
  const oldChaptersByMediaId = resume.oldChaptersByMediaId;

  if (resume.version !== 1 ||
    typeof sourceId !== "string" || !sourceId ||
    !(jobId === null || (typeof jobId === "string" && jobId.length > 0)) ||
    !(previousJobId === null || (typeof previousJobId === "string" && previousJobId.length > 0)) ||
    !isStringArray(mangaIdsValue) || mangaIdsValue.length === 0 ||
    new Set(mangaIdsValue).size !== mangaIdsValue.length ||
    !Array.isArray(reviewedItemsValue) || reviewedItemsValue.length === 0 ||
    !reviewedItemsValue.every(item => isRecord(item) &&
      typeof item.mediaId === "string" && typeof item.toExtensionId === "string" &&
      item.toExtensionId.trim().length > 0 && typeof item.toExternalId === "string" &&
      item.toExternalId.trim().length > 0) ||
    !isSourceMigrationDraftFor(reviewDraft as SourceMigrationDraft, sourceId, mangaIdsValue) ||
    (resume.originSourceName !== undefined && typeof resume.originSourceName !== "string") ||
    (resume.originSourceIconUrl !== undefined && typeof resume.originSourceIconUrl !== "string") ||
    !isStringArray(carriedMediaIdsValue) ||
    new Set(carriedMediaIdsValue).size !== carriedMediaIdsValue.length ||
    !isRecord(oldChaptersByMediaId)) {
    return false;
  }

  const reviewedItems = reviewedItemsValue as SourceMigrationReviewedItem[];
  const mangaIds = mangaIdsValue;
  const carriedMediaIds = carriedMediaIdsValue;
  if (!hasUniqueMangaIdSubset(mangaIds, reviewedItems.map(item => item.mediaId)) ||
    !carriedMediaIds.every(id => mangaIds.includes(id)) ||
    !Object.entries(oldChaptersByMediaId).every(([id, chapters]) =>
      mangaIds.includes(id) && Array.isArray(chapters) && chapters.every(isChapterSnapshotRecord))) {
    return false;
  }
  return true;
}
/**
 * Returns the migration-owned subset visible in a source group.
 * A batch can be reopened from the original source while items remain there,
 * or from a destination source to retry bookmark/preference carryover for titles
 * that have already switched to that destination.
 */
export function sourceMigrationResumeGroupMediaIds(
  resume: SourceMigrationJobResume | null | undefined,
  sourceId: string,
  currentMediaIds: readonly string[],
): string[] | null {
  if (!isValidSourceMigrationJobResume(resume) || !sourceId || currentMediaIds.length === 0) return null;
  if (currentMediaIds.some(id => typeof id !== "string" || !id) ||
    new Set(currentMediaIds).size !== currentMediaIds.length) return null;

  const allowedIds = resume.sourceId === sourceId
    ? resume.mangaIds
    : resume.reviewedItems.filter(item => item.toExtensionId === sourceId).map(item => item.mediaId);
  const allowed = new Set(allowedIds);
  const matches = currentMediaIds.filter(id => allowed.has(id));
  return matches.length ? matches : null;
}

export function isSourceMigrationJobResumeFor(
  resume: SourceMigrationJobResume | null | undefined,
  sourceId: string,
  mangaIds: readonly string[],
): resume is SourceMigrationJobResume {
  const matches = sourceMigrationResumeGroupMediaIds(resume, sourceId, mangaIds);
  return matches !== null && matches.length === mangaIds.length;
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
  /** Reopens a failed carryover attempt, but never repeats completed work. */
  retry(mediaId: string): boolean;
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
    retry(mediaId) {
      if (!mediaId || completed.has(mediaId)) return false;
      attempted.delete(mediaId);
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
  return isSourceMigrationDraftShape(draft) && draft.sourceId === sourceId &&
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
