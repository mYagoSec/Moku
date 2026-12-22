import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  batchMigrationSearchScope,
  clearKeywordSearchSnapshot,
  migrationSearchScope,
  readKeywordSearchSnapshot,
  saveKeywordSearchSnapshot,
  type KeywordSearchSnapshot,
} from "#lib/components/browse/lib/keywordSearchSession.ts";

const sample = (sourceId = "source-a"): KeywordSearchSnapshot => ({
  query: "Naruto",
  localQuery: "Naruto",
  results: [{
    source: {
      id: sourceId,
      name: sourceId,
      displayName: sourceId,
      lang: "en",
      iconUrl: "",
      isNsfw: false,
      isConfigurable: false,
      supportsLatest: false,
      contentType: "MANGA",
    },
    mangas: [{
      id: `media-${sourceId}`,
      title: "Naruto",
      thumbnailUrl: "",
      inLibrary: false,
    }],
    loading: false,
    error: null,
    page: 3,
    hasMore: true,
  }],
  showAdvanced: true,
  selectedLangs: ["en", "pt"],
  renderCount: 18,
  scrollTop: 742,
});

afterEach(() => clearKeywordSearchSnapshot());

test("restores loaded pages, filters and scroll for the same query and scope", () => {
  saveKeywordSearchSnapshot(sample(), "global");
  const restored = readKeywordSearchSnapshot(" Naruto ", "global");

  assert.ok(restored);
  assert.equal(restored.query, "Naruto");
  assert.equal(restored.results[0].page, 3);
  assert.equal(restored.results[0].hasMore, true);
  assert.equal(restored.showAdvanced, true);
  assert.deepEqual(restored.selectedLangs, ["en", "pt"]);
  assert.equal(restored.renderCount, 18);
  assert.equal(restored.scrollTop, 742);
});

test("normal and individual migration searches keep independent snapshots", () => {
  const migrationScope = migrationSearchScope({
    sourceMediaId: "media-1",
    sourceExtensionId: "ext:1",
    sourceEntryId: "entry/1",
  });
  assert.ok(migrationScope.startsWith("migration:"));

  saveKeywordSearchSnapshot(sample("normal-source"), "global");
  saveKeywordSearchSnapshot(sample("migration-source"), migrationScope);

  assert.equal(readKeywordSearchSnapshot("Naruto", "global")?.results[0].source.id, "normal-source");
  assert.equal(readKeywordSearchSnapshot("Naruto", migrationScope)?.results[0].source.id, "migration-source");

  clearKeywordSearchSnapshot(migrationScope);
  assert.equal(readKeywordSearchSnapshot("Naruto", migrationScope), null);
  assert.equal(readKeywordSearchSnapshot("Naruto", "global")?.results[0].source.id, "normal-source");
});

test("batch migration searches isolate snapshots by source and original title", () => {
  const first = batchMigrationSearchScope("source-a", "media-1");
  assert.ok(first.startsWith("migration-batch:"));
  assert.notEqual(first, batchMigrationSearchScope("source-a", "media-2"));
  assert.notEqual(first, batchMigrationSearchScope("source-b", "media-1"));
});

test("returns defensive copies so a remounted tab cannot mutate the saved snapshot", () => {
  saveKeywordSearchSnapshot(sample());
  const restored = readKeywordSearchSnapshot("Naruto");
  assert.ok(restored);

  restored.results[0].mangas.push({ id: "other", title: "Other", thumbnailUrl: "", inLibrary: false });
  restored.selectedLangs.push("ja");

  const secondRead = readKeywordSearchSnapshot("Naruto");
  assert.equal(secondRead?.results[0].mangas.length, 1);
  assert.deepEqual(secondRead?.selectedLangs, ["en", "pt"]);
});

test("discards a snapshot when the query changes within that scope", () => {
  saveKeywordSearchSnapshot(sample());
  assert.equal(readKeywordSearchSnapshot("One Piece"), null);
  assert.equal(readKeywordSearchSnapshot("Naruto"), null);
});

test("does not preserve an empty query or a partially typed query", () => {
  saveKeywordSearchSnapshot({ ...sample(), query: "", localQuery: "" });
  assert.equal(readKeywordSearchSnapshot(""), null);
  saveKeywordSearchSnapshot({ ...sample(), localQuery: "Narut" });
  assert.equal(readKeywordSearchSnapshot("Naruto"), null);
});

test("preserves independent expansion counts for each source rail", () => {
  const snapshot = {
    ...sample(),
    renderCounts: [["source-a", 18], ["source-b", 12]] as [string, number][],
  };
  saveKeywordSearchSnapshot(snapshot, "per-source-render");

  const restored = readKeywordSearchSnapshot("Naruto", "per-source-render");
  assert.deepEqual(restored?.renderCounts, [["source-a", 18], ["source-b", 12]]);

  restored?.renderCounts?.push(["source-c", 24]);
  assert.deepEqual(
    readKeywordSearchSnapshot("Naruto", "per-source-render")?.renderCounts,
    [["source-a", 18], ["source-b", 12]],
  );
});
