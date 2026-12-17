import { test } from "node:test";
import assert from "node:assert/strict";
import { groupDuplicatePairs, hasLibraryCover, buildChapterGapScanTargets, createChapterGapDiagnostic } from "#lib/core/libraryDiagnostics.ts";
import type { Manga } from "#lib/types/index.ts";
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


function manga(overrides: Partial<Manga> = {}): Manga {
  return {
    id: "media-1",
    title: "Example",
    thumbnailUrl: "",
    inLibrary: true,
    extensionId: "source-1",
    sourceEntryId: "entry-1",
    ...overrides,
  };
}

test("chapter-gap scan targets exclude unavailable or non-library entries", () => {
  const targets = buildChapterGapScanTargets([
    manga(),
    manga({ id: "local", extensionId: undefined, sourceEntryId: undefined }),
    manga({ id: "removed", extensionRemovedAt: "2026-12-01T00:00:00Z" }),
    manga({ id: "download", inLibrary: false }),
    manga({ id: "blank", sourceEntryId: " " }),
  ]);
  assert.deepEqual(targets.map(item => item.id), ["media-1"]);
  assert.equal(targets[0].sourceName, null);
});

test("only positive, confidently detected gaps become library findings", () => {
  const target = buildChapterGapScanTargets([manga()])[0];
  assert.equal(createChapterGapDiagnostic(target, null, 120), null);
  assert.equal(createChapterGapDiagnostic(target, 0, 120), null);
  assert.equal(createChapterGapDiagnostic(target, 2, 120)?.missingChapterCount, 2);
});

test("chapter-gap findings tolerate unavailable total counts without inventing them", () => {
  const target = buildChapterGapScanTargets([manga()])[0];
  const finding = createChapterGapDiagnostic(target, 3, null);
  assert.equal(finding?.chapterCount, null);
  assert.equal(finding?.missingChapterCount, 3);
});
