import { test } from "node:test";
import assert from "node:assert/strict";
import { groupDuplicatePairs, hasLibraryCover } from "#lib/core/libraryDiagnostics.ts";
import type { DuplicateMediaSummary, DuplicatePair } from "#lib/server-adapters/types.ts";

function entry(id: string, title = id): DuplicateMediaSummary {
  return {
    id, title, contentType: "MANGA", extensionId: "source", externalId: id,
    extensionName: "Source", sourceName: "Source", thumbnailUrl: null, names: [],
  };
}

const pair = (a: string, b: string, certain = false): DuplicatePair => ({
  a: entry(a), b: entry(b), certain,
});

test("groups connected duplicate pairs without losing pair-level confidence", () => {
  const groups = groupDuplicatePairs([pair("a", "b", true), pair("b", "c", false), pair("x", "y", false)]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].entries.map(item => item.id), ["a", "b", "c"]);
  assert.deepEqual(groups[0].pairs.map(item => item.certain), [true, false]);
  assert.deepEqual(groups[1].entries.map(item => item.id), ["x", "y"]);
});

test("ignores malformed self-pairs and handles an empty list", () => {
  assert.deepEqual(groupDuplicatePairs([]), []);
  assert.deepEqual(groupDuplicatePairs([pair("same", "same")]), []);
});

test("recognizes source cover, metadata cover or per-work override", () => {
  assert.equal(hasLibraryCover({ thumbnailUrl: "https://example.test/a.jpg" }), true);
  assert.equal(hasLibraryCover({ metadataCoverUrl: "https://example.test/b.jpg" }), true);
  assert.equal(hasLibraryCover({ overrideUrl: " local-file " }), true);
  assert.equal(hasLibraryCover({ thumbnailUrl: " ", metadataCoverUrl: null }), false);
});
