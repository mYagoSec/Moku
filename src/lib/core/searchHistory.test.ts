import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSearchHistory, recordSearchHistory, SEARCH_HISTORY_LIMIT } from "#lib/core/searchHistory.ts";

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
