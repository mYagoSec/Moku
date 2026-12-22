import { test } from "node:test";
import assert from "node:assert/strict";
import { countKeywordResults, orderKeywordResultGroups, orderKeywordSources } from "./keywordRanking.ts";

type Group = {
  id: string;
  mangas: { title: string }[];
  loading: boolean;
  error: string | null;
};

test("sources with results stay first and preserve their relative order", () => {
  const groups: Group[] = [
    { id: "empty", mangas: [], loading: false, error: null },
    { id: "hit-a", mangas: [{ title: "A" }], loading: false, error: null },
    { id: "hit-b", mangas: [{ title: "B" }], loading: false, error: null },
  ];

  assert.deepEqual(orderKeywordResultGroups(groups).map((group) => group.id), ["hit-a", "hit-b", "empty"]);
});

test("loading and failed sources are placed between results and completed empty sources", () => {
  const groups: Group[] = [
    { id: "empty-a", mangas: [], loading: false, error: null },
    { id: "error", mangas: [], loading: false, error: "offline" },
    { id: "loading", mangas: [], loading: true, error: null },
    { id: "hit", mangas: [{ title: "Found" }], loading: false, error: null },
    { id: "empty-b", mangas: [], loading: false, error: null },
  ];

  assert.deepEqual(
    orderKeywordResultGroups(groups).map((group) => group.id),
    ["hit", "error", "loading", "empty-a", "empty-b"],
  );
});

test("ordering does not mutate the source array", () => {
  const groups: Group[] = [
    { id: "empty", mangas: [], loading: false, error: null },
    { id: "hit", mangas: [{ title: "Found" }], loading: false, error: null },
  ];
  const original = groups.map((group) => group.id);

  orderKeywordResultGroups(groups);

  assert.deepEqual(groups.map((group) => group.id), original);
});


test("counts keyword results across source rails without deduplicating source discoveries", () => {
  const groups = [
    { mangas: [{ id: "same" }, { id: "a" }] },
    { mangas: [{ id: "same" }, { id: "b" }] },
    { mangas: [] },
  ];

  assert.equal(countKeywordResults(groups), 4);
  assert.equal(countKeywordResults([]), 0);
});
