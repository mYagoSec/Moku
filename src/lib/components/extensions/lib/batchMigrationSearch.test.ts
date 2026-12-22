import { test } from "node:test";
import assert from "node:assert/strict";
import type { SourceMigrationDraft } from "#lib/components/extensions/lib/sourceMigrationDraft.ts";
import { sourceMigrationTaskKey } from "#lib/components/extensions/lib/sourceMigrationDraft.ts";
import {
  completeBatchMigrationTaskKeys,
  markBatchMigrationSkipped,
  nextBatchMigrationIndex,
} from "#lib/components/extensions/lib/batchMigrationSearch.ts";

function draft(entries: Partial<SourceMigrationDraft["entries"][number]>[] = []): SourceMigrationDraft {
  return {
    version: 1,
    sourceId: "origin",
    mangaIds: ["a", "b", "c", "d"],
    phase: "review",
    selectedTargetIds: ["target-1", "target-2"],
    selectedLang: "all",
    completedTaskKeys: [],
    entries: ["a", "b", "c", "d"].map((mediaId, index) => ({
      mediaId,
      options: [],
      selectedSourceId: null,
      selectedExternalId: null,
      manualSelection: false,
      excluded: false,
      ...entries[index],
    })),
  };
}

test("batch task keys use the same identity contract as source migration", () => {
  assert.deepEqual(
    completeBatchMigrationTaskKeys(["a", "b"], ["target-1", "target-2"]),
    [
      sourceMigrationTaskKey("a", "target-1"),
      sourceMigrationTaskKey("a", "target-2"),
      sourceMigrationTaskKey("b", "target-1"),
      sourceMigrationTaskKey("b", "target-2"),
    ],
  );
});

test("next search skips already matched and explicitly excluded titles", () => {
  const value = draft([
    { selectedExternalId: "matched-a" },
    { excluded: true },
    {},
    {},
  ]);
  assert.equal(nextBatchMigrationIndex(value.mangaIds, value, 0), 2);
});

test("skip for now leaves the title eligible for a later global search", () => {
  const value = draft();
  const skipped = markBatchMigrationSkipped(value, "b");

  assert.equal(skipped.entries[1].excluded, false);
  assert.equal(skipped.entries[1].selectedSourceId, null);
  assert.equal(skipped.entries[1].selectedExternalId, null);
  assert.equal(nextBatchMigrationIndex(skipped.mangaIds, skipped, 1), 1);
});

test("skipping preserves other entries and the original library item list", () => {
  const value = draft([{ selectedExternalId: "match-a" }, {}, {}, {}]);
  const skipped = markBatchMigrationSkipped(value, "c");

  assert.deepEqual(skipped.mangaIds, value.mangaIds);
  assert.equal(skipped.entries[0].selectedExternalId, "match-a");
  assert.equal(skipped.entries[1].excluded, false);
  assert.equal(skipped.entries[3].mediaId, "d");
});

test("the next search index is clamped to the available batch", () => {
  const value = draft();
  assert.equal(nextBatchMigrationIndex(value.mangaIds, value, -4), 0);
  assert.equal(nextBatchMigrationIndex(value.mangaIds, value, 99), value.mangaIds.length);
});
