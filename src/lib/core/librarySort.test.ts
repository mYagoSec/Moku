import { test } from "node:test";
import assert from "node:assert/strict";
import { compareLatestFetched } from "#lib/core/librarySort.ts";

test("orders library entries by the last successful chapter sync", () => {
  const recent = { chaptersLastFetchedAt: "2026-12-22T10:00:00.000Z" };
  const older = { chaptersLastFetchedAt: "2026-12-21T10:00:00.000Z" };

  assert.ok(compareLatestFetched(recent, older) < 0);
  assert.ok(compareLatestFetched(older, recent) > 0);
});

test("invalid and missing chapter sync times sort as zero without NaN", () => {
  assert.equal(compareLatestFetched({ chaptersLastFetchedAt: null }, { chaptersLastFetchedAt: "bad" }), 0);
  assert.equal(compareLatestFetched({ chaptersLastFetchedAt: "bad" }, { chaptersLastFetchedAt: "also-bad" }), 0);
});
