import { test } from "node:test";
import assert from "node:assert/strict";
import { orderKeywordResultGroups, orderKeywordSources } from "./keywordRanking.ts";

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


test("global language priority is stronger than pins, while pins still order variants within a language", () => {
  const sources = [
    { id: "en-pinned", lang: "en", displayName: "XComic English" },
    { id: "all", lang: "all", displayName: "XComic All" },
    { id: "pt", lang: "pt-br", displayName: "XComic Portuguese" },
    { id: "en-second", lang: "en", displayName: "Other English" },
  ];

  assert.deepEqual(
    orderKeywordSources(sources, ["en-pinned", "en-second"], ["pt-br", "en", "all"]).map((source) => source.id),
    ["pt", "en-pinned", "en-second", "all"],
  );
});
