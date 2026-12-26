import { test } from "node:test";
import assert from "node:assert/strict";
import type { MediaSource } from "#lib/server-adapters/types.ts";
import type { LibraryManga } from "#lib/components/extensions/lib/extensionLibrary.ts";
import { libraryByUnavailableSource } from "#lib/components/extensions/lib/extensionLibrary.ts";

function mediaSource(overrides: Partial<MediaSource> = {}): MediaSource {
  return {
    id: "100",
    kind: "extension",
    extensionId: "97",
    sourceId: "1448906013733277368",
    extensionName: "MangaBall",
    extensionIconUrl: null,
    extensionLang: "pt-BR",
    packageName: "eu.kanade.tachiyomi.extension.all.mangaball",
    externalId: "berserk-6851544a702284f8341782f2",
    title: "Berserk",
    coverUrl: null,
    active: false,
    priority: 0,
    chapterCount: 0,
    available: false,
    extensionRemovedAt: "2026-12-26T00:00:00Z",
    chaptersSyncedAt: null,
    addedAt: "2026-12-25T00:00:00Z",
    ...overrides,
  };
}

function libraryItem(id: string, sources: MediaSource[]): LibraryManga {
  return {
    id,
    title: id,
    thumbnailUrl: "",
    unreadCount: 0,
    downloadCount: 0,
    source: null,
    sources,
  };
}

test("unavailable extension variants are exposed as distinct migration groups", () => {
  const items = [
    libraryItem("berserk", [mediaSource()]),
    libraryItem("vagabond", [mediaSource({
      id: "101",
      externalId: "vagabond",
      title: "Vagabond",
    })]),
    libraryItem("one-piece", [mediaSource({
      id: "102",
      sourceId: "2002",
      externalId: "one-piece",
      title: "One Piece",
      extensionLang: "en",
    })]),
  ];

  const groups = libraryByUnavailableSource(items);
  assert.deepEqual(groups.map(group => group.sourceId), [
    "97@1448906013733277368",
    "97@2002",
  ]);
  assert.deepEqual(groups.map(group => group.manga.map(item => item.id)), [
    ["berserk", "vagabond"],
    ["one-piece"],
  ]);
});

test("available variants and local sources are not offered as unavailable migration targets", () => {
  const groups = libraryByUnavailableSource([
    libraryItem("available", [mediaSource({ available: true, extensionRemovedAt: null })]),
    libraryItem("local", [mediaSource({ kind: "local", extensionId: null, sourceId: null })]),
    libraryItem("removed", [mediaSource()]),
  ]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].sourceId, "97@1448906013733277368");
  assert.deepEqual(groups[0].manga.map(item => item.id), ["removed"]);
});

test("the same unavailable source is only listed once per work", () => {
  const groups = libraryByUnavailableSource([
    libraryItem("berserk", [mediaSource(), mediaSource({ id: "200" })]),
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].manga.map(item => item.id), ["berserk"]);
});
