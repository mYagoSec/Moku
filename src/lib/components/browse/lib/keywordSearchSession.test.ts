import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  clearKeywordSearchSnapshot,
  readKeywordSearchSnapshot,
  saveKeywordSearchSnapshot,
  type KeywordSearchSnapshot,
} from "#lib/components/browse/lib/keywordSearchSession.ts";

const sample = (): KeywordSearchSnapshot => ({
  query: "Naruto",
  localQuery: "Naruto",
  results: [{
    source: {
      id: "source-a",
      name: "Source A",
      displayName: "Source A",
      lang: "en",
      iconUrl: "",
      isNsfw: false,
      isConfigurable: false,
      supportsLatest: false,
      contentType: "MANGA",
    },
    mangas: [{
      id: "media-a",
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

afterEach(clearKeywordSearchSnapshot);

test("restores loaded pages, filters and scroll for the same query", () => {
  saveKeywordSearchSnapshot(sample());
  const restored = readKeywordSearchSnapshot(" Naruto ");

  assert.ok(restored);
  assert.equal(restored.query, "Naruto");
  assert.equal(restored.results[0].page, 3);
  assert.equal(restored.results[0].hasMore, true);
  assert.equal(restored.showAdvanced, true);
  assert.deepEqual(restored.selectedLangs, ["en", "pt"]);
  assert.equal(restored.renderCount, 18);
  assert.equal(restored.scrollTop, 742);
});

test("returns defensive copies so a remounted tab cannot mutate the saved snapshot", () => {
  saveKeywordSearchSnapshot(sample());
  const restored = readKeywordSearchSnapshot("Naruto");
  assert.ok(restored);

  restored.results[0].mangas.push({
    id: "other",
    title: "Other",
    thumbnailUrl: "",
    inLibrary: false,
  });
  restored.selectedLangs.push("ja");

  const secondRead = readKeywordSearchSnapshot("Naruto");
  assert.equal(secondRead?.results[0].mangas.length, 1);
  assert.deepEqual(secondRead?.selectedLangs, ["en", "pt"]);
});

test("discards a snapshot when the query changes", () => {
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
