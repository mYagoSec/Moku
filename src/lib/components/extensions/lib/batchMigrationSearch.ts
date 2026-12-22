import { sourceMigrationTaskKey, type SourceMigrationDraft } from "#lib/components/extensions/lib/sourceMigrationDraft.ts";

/** Mark the title × target-source matrix as consumed by the one-title Global Search flow. */
export function completeBatchMigrationTaskKeys(
  mediaIds: readonly string[],
  targetSourceIds: readonly string[],
): string[] {
  return mediaIds.flatMap(mediaId =>
    targetSourceIds.map(sourceId => sourceMigrationTaskKey(mediaId, sourceId)),
  );
}

/** Return the next title that is neither explicitly excluded nor already matched. */
export function nextBatchMigrationIndex(
  mediaIds: readonly string[],
  draft: SourceMigrationDraft,
  startAt = 0,
): number {
  for (let index = Math.max(0, Math.floor(startAt)); index < mediaIds.length; index++) {
    const entry = draft.entries.find(item => item.mediaId === mediaIds[index]);
    if (!entry || (!entry.excluded && !entry.selectedExternalId)) return index;
  }
  return mediaIds.length;
}

/** Skipping a search only defers the title; it must not mark the title excluded from migration. */
export function markBatchMigrationSkipped(
  draft: SourceMigrationDraft,
  mediaId: string,
): SourceMigrationDraft {
  return {
    ...draft,
    phase: "review",
    entries: draft.entries.map(entry => entry.mediaId === mediaId
      ? {
          ...entry,
          selectedSourceId: null,
          selectedExternalId: null,
          manualSelection: false,
          excluded: false,
        }
      : entry),
  };
}
