import { test } from "node:test";
import assert from "node:assert/strict";
import { firstUniqueMangaSessions } from "#lib/components/home/activityFeedEntries.ts";

test("keeps the newest session per manga in input order and stops at the requested limit", () => {
  const sessions = [
    { id: "a1", mangaId: "a" },
    { id: "b1", mangaId: "b" },
    { id: "a2", mangaId: "a" },
    { id: "c1", mangaId: "c" },
    { id: "d1", mangaId: "d" },
    { id: "e1", mangaId: "e" },
  ];

  assert.deepEqual(firstUniqueMangaSessions(sessions, 3).map((item) => item.id), ["a1", "b1", "c1"]);
});

test("returns no sessions for a zero limit and handles empty input", () => {
  assert.deepEqual(firstUniqueMangaSessions([{ id: "a", mangaId: "a" }], 0), []);
  assert.deepEqual(firstUniqueMangaSessions([], 5), []);
});

test("does not mutate the history session array", () => {
  const sessions = [{ id: "a1", mangaId: "a" }, { id: "a2", mangaId: "a" }];
  const original = [...sessions];

  firstUniqueMangaSessions(sessions, 5);

  assert.deepEqual(sessions, original);
});
