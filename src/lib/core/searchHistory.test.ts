import { test } from "node:test";
import assert from "node:assert/strict";
import { clearSourceSearchHistory, normalizeSearchHistory, normalizeSourceSearchHistory, recordSearchHistory, recordSourceSearchHistory, removeSourceSearchHistoryEntry, SEARCH_HISTORY_LIMIT } from "#lib/core/searchHistory.ts";

test("recordSearchHistory trims queries and moves duplicate searches to the top", () => {
  const current = [
    { query: "One Piece", createdAt: 10 },
    { query: "Frieren", createdAt: 9 },
  ];
  const next = recordSearchHistory(current, "  one   piece  ", 20);
  assert.deepEqual(next, [
    { query: "one   piece", createdAt: 20 },
    { query: "Frieren", createdAt: 9 },
  ]);
});

test("recordSearchHistory ignores empty input and caps history length", () => {
  assert.deepEqual(recordSearchHistory([{ query: "Existing", createdAt: 1 }], "  "), [
    { query: "Existing", createdAt: 1 },
  ]);
  const history = Array.from({ length: SEARCH_HISTORY_LIMIT + 3 }, (_, i) => ({
    query: `Query ${i}`,
    createdAt: i,
  }));
  const next = recordSearchHistory(history, "Newest", 100);
  assert.equal(next.length, SEARCH_HISTORY_LIMIT);
  assert.equal(next[0].query, "Newest");
});

test("normalizeSearchHistory removes invalid, empty and duplicate entries", () => {
  assert.deepEqual(normalizeSearchHistory([
    { query: " A ", createdAt: 1 },
    { query: "a", createdAt: 2 },
    { query: " ", createdAt: 3 },
    { query: 5, createdAt: 4 },
    null,
  ]), [{ query: "A", createdAt: 1 }]);
});

test("normalizeSearchHistory safely handles legacy or corrupt values", () => {
  assert.deepEqual(normalizeSearchHistory(undefined), []);
  assert.deepEqual(normalizeSearchHistory("not-an-array"), []);
  assert.deepEqual(normalizeSearchHistory([{ query: "valid", createdAt: Number.NaN }]), [
    { query: "valid", createdAt: 0 },
  ]);
});


test("source search histories remain independent and keep their own recent order", () => {
  const current = {
    sourceA: [{ query: "Naruto", createdAt: 1 }],
    sourceB: [{ query: "Naruto", createdAt: 2 }],
  };
  const next = recordSourceSearchHistory(current, "sourceA", "Bleach", 3);
  assert.deepEqual(next.sourceA.map((entry) => entry.query), ["Bleach", "Naruto"]);
  assert.deepEqual(next.sourceB, current.sourceB);
});

test("source search history normalizes invalid entries and applies the per-source limit", () => {
  const history = Array.from({ length: SEARCH_HISTORY_LIMIT + 2 }, (_, index) => ({
    query: `Search ${index}`,
    createdAt: index,
  }));
  const normalized = normalizeSourceSearchHistory({
    sourceA: history,
    "  ": [{ query: "Ignored", createdAt: 1 }],
    sourceB: "invalid",
  });
  assert.equal(normalized.sourceA.length, SEARCH_HISTORY_LIMIT);
  assert.equal(normalized.sourceB, undefined);
  assert.equal(normalized[""], undefined);
});

test("source search history can remove one query or clear only one source", () => {
  const current = {
    sourceA: [{ query: "Naruto", createdAt: 1 }, { query: "Bleach", createdAt: 2 }],
    sourceB: [{ query: "Naruto", createdAt: 3 }],
  };
  const removed = removeSourceSearchHistoryEntry(current, "sourceA", "NARUTO");
  assert.deepEqual(removed.sourceA.map((entry) => entry.query), ["Bleach"]);
  assert.deepEqual(removed.sourceB, current.sourceB);

  const cleared = clearSourceSearchHistory(current, "sourceA");
  assert.equal(cleared.sourceA, undefined);
  assert.deepEqual(cleared.sourceB, current.sourceB);
});
