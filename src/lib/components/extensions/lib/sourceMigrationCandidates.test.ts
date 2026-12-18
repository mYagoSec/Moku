import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeSourceMigrationCandidates, preferredSourceMigrationCandidate, shouldFetchNextSourceMigrationPage, groupSourceMigrationSearchTasks, MAX_SOURCE_MIGRATION_SEARCH_PAGES, MAX_CONCURRENT_SOURCE_MIGRATION_SEARCH_SOURCES } from "#lib/components/extensions/lib/sourceMigrationCandidates.ts";
import type { Manga, Source } from "#lib/types/index.ts";

function source(id: string, displayName = id): Source {
  return {
    id, name: id, displayName, lang: "en", iconUrl: "", isNsfw: false,
    isConfigurable: false, supportsLatest: true, contentType: "MANGA",
  };
}

function candidate(sourceId: string, externalId: string, similarity: number, title = externalId) {
  const manga: Manga = {
    id: `${sourceId}:${externalId}`, title, thumbnailUrl: "", inLibrary: false,
    sourceEntryId: externalId, extensionId: sourceId,
  };
  return { manga, similarity, source: source(sourceId) };
}

test("keeps identical external IDs from different sources as independent candidates", () => {
  const options = mergeSourceMigrationCandidates([], [
    candidate("a", "/same", 0.9),
    candidate("b", "/same", 0.8),
  ]);
  assert.equal(options.length, 2);
  assert.deepEqual(options.map(option => option.source.id), ["a", "b"]);
});

test("deduplicates one source result and keeps its best similarity", () => {
  const options = mergeSourceMigrationCandidates([], [
    candidate("a", "/same", 0.6),
    candidate("a", "/same", 0.95),
  ]);
  assert.equal(options.length, 1);
  assert.equal(options[0].similarity, 0.95);
});

test("keeps alternatives from several sources while applying per-source and global limits", () => {
  const options = mergeSourceMigrationCandidates([], [
    ...Array.from({ length: 8 }, (_, i) => candidate("a", `/a-${i}`, 1 - i * 0.01)),
    candidate("b", "/b-1", 0.8),
    candidate("c", "/c-1", 0.7),
  ], 3, 5);
  assert.equal(options.length, 5);
  assert.equal(options.filter(option => option.source.id === "a").length, 3);
  assert.ok(options.some(option => option.source.id === "b"));
  assert.ok(options.some(option => option.source.id === "c"));
});

test("automatic selection keeps the existing conservative threshold", () => {
  const options = [
    candidate("a", "/low", 0.3),
    candidate("b", "/high", 0.7),
  ];
  assert.equal(preferredSourceMigrationCandidate(options)?.manga.sourceEntryId, "/high");
  assert.equal(preferredSourceMigrationCandidate([options[0]]), null);
  assert.equal(preferredSourceMigrationCandidate([]), null);
});


test("continues source searches across available pages but respects the page cap", () => {
  assert.equal(MAX_SOURCE_MIGRATION_SEARCH_PAGES, 3);
  assert.equal(shouldFetchNextSourceMigrationPage(1, true), true);
  assert.equal(shouldFetchNextSourceMigrationPage(2, true), true);
  assert.equal(shouldFetchNextSourceMigrationPage(3, true), false);
  assert.equal(shouldFetchNextSourceMigrationPage(1, false), false);
});

test("source search pagination rejects invalid page values and honors explicit limits", () => {
  assert.equal(shouldFetchNextSourceMigrationPage(0, true), false);
  assert.equal(shouldFetchNextSourceMigrationPage(1.5, true), false);
  assert.equal(shouldFetchNextSourceMigrationPage(1, true, 1), false);
  assert.equal(shouldFetchNextSourceMigrationPage(2, true, 4), true);
  assert.equal(shouldFetchNextSourceMigrationPage(4, true, 4), false);
});


test("groups source searches into independent sequential queues", () => {
  const tasks = [
    { source: source("a"), mediaId: "one" },
    { source: source("b"), mediaId: "one" },
    { source: source("a"), mediaId: "two" },
    { source: source("c"), mediaId: "one" },
    { source: source("b"), mediaId: "two" },
  ];
  const queues = groupSourceMigrationSearchTasks(tasks);
  assert.deepEqual(queues.map(queue => queue.sourceId), ["a", "b", "c"]);
  assert.deepEqual(queues.map(queue => queue.tasks.map(task => task.mediaId)), [
    ["one", "two"], ["one", "two"], ["one"],
  ]);
  assert.equal(MAX_CONCURRENT_SOURCE_MIGRATION_SEARCH_SOURCES, 4);
});
