import { test } from "node:test";
import assert from "node:assert/strict";
import { groupDuplicatePairs, hasLibraryCover, buildChapterGapScanTargets, buildAlternativeChapterGapScanTargets, createChapterGapDiagnostic } from "#lib/core/libraryDiagnostics.ts";
import type { Manga } from "#lib/types/index.ts";
import type { DuplicateMediaSummary, DuplicatePair, MediaSource } from "#lib/server-adapters/types.ts";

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


function mediaSource(overrides: Partial<MediaSource> = {}): MediaSource {
  return {
    id: "source-1",
    kind: "extension",
    extensionId: "11",
    sourceId: "11001",
    extensionName: "Alternative Source",
    extensionIconUrl: null,
    extensionLang: "en",
    packageName: "org.example.alternative",
    externalId: "/entry",
    title: "Example",
    coverUrl: null,
    active: false,
    priority: 1,
    chapterCount: 120,
    available: true,
    extensionRemovedAt: null,
    chaptersSyncedAt: null,
    addedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

test("fallback chapter-gap targets use installed attached sources in source priority order", () => {
  const entry = manga();
  const targets = buildAlternativeChapterGapScanTargets(entry, [
    mediaSource({ id: "late", packageName: "org.example.late", priority: 4, extensionName: "Late" }),
    mediaSource({ id: "missing", available: false, packageName: "org.example.missing" }),
    mediaSource({ id: "local", kind: "local", packageName: "local" }),
    mediaSource({ id: "first", packageName: "org.example.first", priority: 0, extensionName: "First" }),
    mediaSource({ id: "removed", available: false, extensionRemovedAt: "2026-12-01T00:00:00Z" }),
    mediaSource({ id: "reinstalled", packageName: "org.example.reinstalled", extensionName: "Reinstalled", extensionRemovedAt: "2026-12-01T00:00:00Z" }),
  ]);
  assert.deepEqual(targets.map(target => target.sourceName), ["First", "Reinstalled", "Late"]);
  assert.equal(targets[0].extensionId, "org.example.first");
  assert.equal(targets[0].id, entry.id);
  assert.equal(targets[0].isAlternative, true);
});

test("fallback scan can omit the failed active source and deduplicates source identities", () => {
  const targets = buildAlternativeChapterGapScanTargets(manga(), [
    mediaSource({ id: "active", active: true, packageName: "org.example.primary" }),
    mediaSource({ id: "fallback", active: false, packageName: "org.example.fallback", priority: 1 }),
    mediaSource({ id: "duplicate", active: false, packageName: "org.example.fallback", priority: 2 }),
  ], true);
  assert.deepEqual(targets.map(target => target.sourceName), ["Alternative Source"]);
  assert.equal(targets[0].sourceEntryId, "/entry");
});

test("primary chapter-gap targets carry a stable source identity", () => {
  const target = buildChapterGapScanTargets([manga()])[0];
  assert.equal(target.isAlternative, false);
  assert.equal(target.scanKey, "primary:source-1:entry-1");
});
