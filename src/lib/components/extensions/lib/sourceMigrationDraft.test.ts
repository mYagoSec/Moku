import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canCloseSourceMigration,
  createSourceMigrationCarryoverTracker,
  isSourceMigrationJobForGroup,
  isSourceMigrationJobResumeFor,
  isSourceMigrationDraftFor,
  revalidateSourceMigrationDraft,
  sourceMigrationTaskKey,
  sourceMigrationJobMatchesResume,
  sourceMigrationResumeGroupMediaIds,
  type SourceMigrationDraft,
  type SourceMigrationJobResume,
} from "#lib/components/extensions/lib/sourceMigrationDraft.ts";
import type { Manga, Source } from "#lib/types/index.ts";

function source(id: string): Source {
  return {
    id, name: id, displayName: id, lang: "en", iconUrl: "", isNsfw: false,
    isConfigurable: false, supportsLatest: true, contentType: "MANGA",
  };
}

function makeDraft(): SourceMigrationDraft {
  const a = source("a");
  const b = source("b");
  const manga = (id: string): Manga => ({
    id, title: id, thumbnailUrl: "", inLibrary: false,
    extensionId: "a", sourceEntryId: "/"+id,
  });
  return {
    version: 1,
    sourceId: "original",
    mangaIds: ["one", "two"],
    phase: "review",
    selectedTargetIds: ["a", "b", "removed"],
    selectedLang: "en",
    completedTaskKeys: [
      sourceMigrationTaskKey("one", "a"),
      sourceMigrationTaskKey("two", "removed"),
    ],
    entries: [{
      mediaId: "one",
      options: [
        { manga: manga("one-a"), source: a, similarity: 0.9 },
        { manga: manga("one-b"), source: b, similarity: 0.8 },
        { manga: manga("one-removed"), source: { ...b, id: "removed" }, similarity: 0.7 },
      ],
      selectedSourceId: "b",
      selectedExternalId: "/one-b",
      manualSelection: true,
      excluded: false,
    }],
  };
}

test("draft identity requires the same source and exact set of library titles", () => {
  const saved = makeDraft();
  assert.equal(isSourceMigrationDraftFor(saved, "original", ["two", "one"]), true);
  assert.equal(isSourceMigrationDraftFor(saved, "other", ["one", "two"]), false);
  assert.equal(isSourceMigrationDraftFor(saved, "original", ["one"]), false);
  assert.equal(isSourceMigrationDraftFor(saved, "original", ["one", "two", "three"]), false);
});

test("revalidation removes uninstalled targets, their candidates and their checkpoints", () => {
  const restored = revalidateSourceMigrationDraft(makeDraft(), [source("a"), source("b")]);
  assert.deepEqual(restored.selectedTargetIds, ["a", "b"]);
  assert.deepEqual(restored.completedTaskKeys, [sourceMigrationTaskKey("one", "a")]);
  assert.deepEqual(restored.entries[0].options.map(option => option.source.id), ["a", "b"]);
  assert.equal(restored.entries[0].selectedSourceId, "b");
  assert.equal(restored.entries[0].manualSelection, true);
});

test("removing a manually selected extension clears only that manual choice", () => {
  const restored = revalidateSourceMigrationDraft(makeDraft(), [source("a")]);
  assert.deepEqual(restored.selectedTargetIds, ["a"]);
  assert.deepEqual(restored.entries[0].options.map(option => option.source.id), ["a"]);
  assert.equal(restored.entries[0].selectedSourceId, null);
  assert.equal(restored.entries[0].selectedExternalId, null);
  assert.equal(restored.entries[0].manualSelection, false);
});

test("task keys cannot collide when IDs contain punctuation", () => {
  assert.notEqual(sourceMigrationTaskKey("a:b", "c"), sourceMigrationTaskKey("a", "b:c"));
});

test("a legacy client-driven batch cannot be closed before it finishes", () => {
  assert.equal(canCloseSourceMigration("migrating", false), false);
  assert.equal(canCloseSourceMigration("migrating", true), true);
  assert.equal(canCloseSourceMigration("pick-target", false), true);
  assert.equal(canCloseSourceMigration("review", false), true);
  assert.equal(canCloseSourceMigration("done", false), true);
});


test("server job resume is bound to the exact source and library group", () => {
  const resume: SourceMigrationJobResume = {
    version: 1,
    sourceId: "original",
    mangaIds: ["one", "two"],
    jobId: "17",
    previousJobId: "16",
    reviewedItems: [
      { mediaId: "one", toExtensionId: "b", toExternalId: "/one-b" },
      { mediaId: "two", toExtensionId: "a", toExternalId: "/two-a" },
    ],
    reviewDraft: makeDraft(),
    originSourceName: "Original source",
    originSourceIconUrl: "https://example.invalid/original.png",
    carriedMediaIds: ["two"],
    oldChaptersByMediaId: { one: [{ id: "chapter-1", number: 1 }] },
  };
  assert.equal(isSourceMigrationJobResumeFor(resume, "original", ["two", "one"]), true);
  assert.equal(isSourceMigrationJobResumeFor({ ...resume, jobId: null }, "original", ["two", "one"]), true);
  assert.equal(isSourceMigrationJobResumeFor({
    ...resume,
    reviewedItems: [resume.reviewedItems[0]],
  }, "original", ["one", "two"]), true);
  assert.equal(isSourceMigrationJobResumeFor({ ...resume, reviewedItems: [] }, "original", ["two", "one"]), false);
  assert.equal(isSourceMigrationJobResumeFor(resume, "other", ["one", "two"]), false);
  assert.equal(isSourceMigrationJobResumeFor(resume, "original", ["one"]), true);
  assert.equal(isSourceMigrationJobResumeFor(resume, "original", ["two"]), true);
  assert.equal(isSourceMigrationJobResumeFor(resume, "original", []), false);
  assert.equal(isSourceMigrationJobResumeFor(resume, "original", ["unrelated"]), false);
  assert.equal(isSourceMigrationJobResumeFor(resume, "original", ["one", "two", "three"]), false);
  assert.equal(isSourceMigrationJobResumeFor(resume, "b", ["one"]), true);
  assert.equal(isSourceMigrationJobResumeFor(resume, "b", ["two"]), false);
  assert.equal(isSourceMigrationJobResumeFor({ ...resume, oldChaptersByMediaId: { unrelated: [] } }, "original", ["one", "two"]), false);
  assert.equal(isSourceMigrationJobResumeFor({ ...resume, carriedMediaIds: ["unrelated"] }, "original", ["one", "two"]), false);
  assert.equal(isSourceMigrationJobResumeFor({ ...resume, reviewedItems: [{ ...resume.reviewedItems[0], toExternalId: "" }, resume.reviewedItems[1]] }, "original", ["one", "two"]), false);
});


test("a running job only reconnects to the matching source group", () => {
  const group = [
    { id: "one", source: { id: "original" } },
    { id: "two", source: { id: "original" } },
    { id: "three", source: { id: "other" } },
  ];
  assert.equal(isSourceMigrationJobForGroup(["two", "one"], "original", group.slice(0, 2)), true);
  assert.equal(isSourceMigrationJobForGroup(["one", "three"], "original", group), false);
  assert.equal(isSourceMigrationJobForGroup(["unknown"], "original", group), false);
  assert.equal(isSourceMigrationJobForGroup(["one", "one"], "original", group), false);
  assert.equal(isSourceMigrationJobForGroup([], "original", group), false);
  assert.equal(isSourceMigrationJobForGroup(["one"], "original", [...group.slice(0, 2), { id: "missing-source", source: null }]), false);
});

test("carryover snapshots include only successfully completed work", () => {
  const tracker = createSourceMigrationCarryoverTracker(["already-done"]);
  assert.equal(tracker.begin("already-done"), false);
  assert.equal(tracker.begin("in-flight"), true);
  assert.equal(tracker.begin("in-flight"), false);
  tracker.complete("never-started");
  assert.deepEqual(tracker.snapshot(), ["already-done"]);

  // Closing before the asynchronous transfer resolves must not persist it as complete.
  const reopened = createSourceMigrationCarryoverTracker(tracker.snapshot());
  assert.equal(reopened.begin("in-flight"), true);
  reopened.complete("in-flight");
  assert.deepEqual(reopened.snapshot(), ["already-done", "in-flight"]);
  assert.equal(reopened.begin("in-flight"), false);

  // A failed attempt can be retried in the same modal; completed work is immutable.
  const failedAttempt = createSourceMigrationCarryoverTracker();
  assert.equal(failedAttempt.begin("retry-me"), true);
  assert.equal(failedAttempt.snapshot().includes("retry-me"), false);
  assert.equal(failedAttempt.retry("retry-me"), true);
  assert.equal(failedAttempt.begin("retry-me"), false);
  failedAttempt.complete("retry-me");
  assert.deepEqual(failedAttempt.snapshot(), ["retry-me"]);
  assert.equal(failedAttempt.retry("retry-me"), false);
});

test("recovered jobs must match every reviewed destination in the original order", () => {
  const resume: SourceMigrationJobResume = {
    version: 1, sourceId: "original", mangaIds: ["one", "two"], jobId: "17", previousJobId: "16",
    reviewedItems: [
      { mediaId: "one", toExtensionId: "b", toExternalId: "/one-b" },
      { mediaId: "two", toExtensionId: "a", toExternalId: "/two-a" },
    ],
    reviewDraft: makeDraft(), carriedMediaIds: [], oldChaptersByMediaId: {},
  };
  assert.equal(sourceMigrationJobMatchesResume(resume.reviewedItems, resume), true);
  assert.equal(sourceMigrationJobMatchesResume([...resume.reviewedItems].reverse(), resume), false);
  assert.equal(sourceMigrationJobMatchesResume(
    [{ ...resume.reviewedItems[0], toExternalId: "/different" }, resume.reviewedItems[1]], resume,
  ), false);
});

test("malformed persisted review shapes are rejected without throwing", () => {
  const valid = makeDraft();
  assert.equal(isSourceMigrationDraftFor({ ...valid, entries: null } as unknown as SourceMigrationDraft, "original", ["one", "two"]), false);
  assert.equal(isSourceMigrationDraftFor({ ...valid, selectedTargetIds: null } as unknown as SourceMigrationDraft, "original", ["one", "two"]), false);
  assert.equal(isSourceMigrationDraftFor({ ...valid, entries: [{ ...valid.entries[0], options: [null] }] } as unknown as SourceMigrationDraft, "original", ["one", "two"]), false);
});

test("malformed resume snapshots are rejected without throwing", () => {
  const valid: SourceMigrationJobResume = {
    version: 1, sourceId: "original", mangaIds: ["one", "two"], jobId: null, previousJobId: null,
    reviewedItems: [{ mediaId: "one", toExtensionId: "b", toExternalId: "/one-b" }],
    reviewDraft: makeDraft(), carriedMediaIds: [],
    oldChaptersByMediaId: { one: [{ id: "chapter-1", number: 1 }] },
  };
  assert.equal(isSourceMigrationJobResumeFor({ ...valid, carriedMediaIds: null } as unknown as SourceMigrationJobResume, "original", valid.mangaIds), false);
  assert.equal(isSourceMigrationJobResumeFor({ ...valid, oldChaptersByMediaId: null } as unknown as SourceMigrationJobResume, "original", valid.mangaIds), false);
  assert.equal(isSourceMigrationJobResumeFor({ ...valid, reviewedItems: null } as unknown as SourceMigrationJobResume, "original", valid.mangaIds), false);
  assert.equal(isSourceMigrationJobResumeFor({ ...valid, reviewDraft: { ...valid.reviewDraft, entries: null } as unknown as SourceMigrationDraft }, "original", valid.mangaIds), false);
});


test("resume can be reopened from the remaining old source or the migrated destination group", () => {
  const resume: SourceMigrationJobResume = {
    version: 1,
    sourceId: "original",
    mangaIds: ["one", "two", "three"],
    jobId: "22",
    previousJobId: "22",
    reviewedItems: [
      { mediaId: "one", toExtensionId: "target-a", toExternalId: "/one" },
      { mediaId: "two", toExtensionId: "target-a", toExternalId: "/two" },
      { mediaId: "three", toExtensionId: "target-b", toExternalId: "/three" },
    ],
    reviewDraft: {
      ...makeDraft(),
      mangaIds: ["one", "two", "three"],
      entries: [],
    },
    carriedMediaIds: ["one"],
    oldChaptersByMediaId: { one: [{ id: "chapter-1", number: 1 }] },
  };
  assert.deepEqual(sourceMigrationResumeGroupMediaIds(resume, "original", ["three", "unrelated"]), ["three"]);
  assert.deepEqual(sourceMigrationResumeGroupMediaIds(resume, "target-a", ["one", "two", "unrelated"]), ["one", "two"]);
  assert.equal(sourceMigrationResumeGroupMediaIds(resume, "target-b", ["two"]), null);
  assert.equal(sourceMigrationResumeGroupMediaIds(resume, "unrelated-source", ["one"]), null);
  assert.equal(isSourceMigrationJobResumeFor(resume, "target-a", ["one", "two"]), true);
});
