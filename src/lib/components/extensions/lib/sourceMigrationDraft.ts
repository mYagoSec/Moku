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

export function sourceMigrationTaskKey(mediaId: string, sourceId: string): string {
  return JSON.stringify([mediaId, sourceId]);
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
  if (!draft || draft.version !== 1 || draft.sourceId !== sourceId) return false;
  const expected = [...new Set(mangaIds)].sort();
  const stored = [...new Set(draft.mangaIds)].sort();
  return expected.length === mangaIds.length &&
    stored.length === draft.mangaIds.length &&
    expected.length === stored.length &&
    expected.every((id, index) => id === stored[index]);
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
