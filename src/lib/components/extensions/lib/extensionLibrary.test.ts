import { test } from "node:test";
import assert from "node:assert/strict";
import { libraryByUnavailableSource, type LibraryManga } from "./extensionLibrary.ts";
import type { MediaSource } from "#lib/server-adapters/types.ts";

function source(overrides: Partial<MediaSource> = {}): MediaSource {
  return {
    id: "source-row-1",
    kind: "extension",
    extensionId: "97",
    sourceId: "1448906013733277368",
    extensionName: "Manga Ball",
    extensionIconUrl: null,
    extensionLang: "pt-br",
    packageName: "eu.kanade.tachiyomi.extension.ptbr.mangaball",
    externalId: "berserk-6851544a702284f8341782f2",
    title: "Berserk",
    coverUrl: null,
    active: true,
    priority: 0,
    chapterCount: 120,
    available: false,
    extensionRemovedAt: "2026-12-26T00:00:00Z",
    chaptersSyncedAt: null,
    addedAt: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

function manga(id: string, sources: MediaSource[] = []): LibraryManga {
  return {
    id,
    title: `Work ${id}`,
    thumbnailUrl: "",
    unreadCount: 0,
    downloadCount: 0,
    source: null,
    sources,
  };
}

test("unavailable extension sources become separate migration groups", () => {
  const groups = libraryByUnavailableSource([
    manga("13188", [source()]),
    manga("13189", [source({ id: "source-row-2", externalId: "berserk-2", title: "Berserk 2" })]),
  ]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].sourceId, "97@1448906013733277368");
  assert.equal(groups[0].displayName, "Manga Ball");
  assert.deepEqual(groups[0].manga.map((entry) => entry.id), ["13188", "13189"]);
});

test("available, local and duplicate source rows are not migration candidates", () => {
  const missing = source();
  const available = source({ id: "source-live", sourceId: "1448906013733277369", available: true, extensionRemovedAt: null });
  const local: MediaSource = { ...source(), id: "local-1", kind: "local", extensionId: null, sourceId: null, available: false };
  const groups = libraryByUnavailableSource([
    manga("13188", [missing, { ...missing, id: "source-row-duplicate" }, available, local]),
  ]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].manga.length, 1);
  assert.deepEqual(groups[0].manga.map((entry) => entry.id), ["13188"]);
});

test("missing extension IDs retain an explicit, non-guessed origin identity", () => {
  const origin = source({ extensionId: null, sourceId: "1448906013733277368" });
  const groups = libraryByUnavailableSource([manga("13188", [origin])]);

  assert.equal(groups.length, 1);
  assert.match(groups[0].sourceId, /^__removed__:/);
  assert.equal(groups[0].manga[0].source?.id, groups[0].sourceId);
});
