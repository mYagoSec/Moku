import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_HOME_HIGHLIGHTS_SETTINGS,
  buildHomeHighlightItems,
  dedupeHomePopularItems,
  normalizeHomeHighlightsSettings,
} from "#lib/core/homeHighlights.ts";
import type { Manga } from "#lib/types/manga.ts";
import type { ReadSession } from "#lib/types/history.ts";

function manga(id: string, addedAt = 0): Manga {
  return { id, title: `Title ${id}`, thumbnailUrl: `/${id}.jpg`, inLibrary: true, addedAt };
}

function session(id: string, endedAt: number, chaptersSpanned = 1): ReadSession {
  return {
    id: `session-${id}-${endedAt}`,
    mangaId: id,
    mangaTitle: `Title ${id}`,
    thumbnailUrl: `/${id}.jpg`,
    startChapterId: "1",
    startChapterName: "Chapter 1",
    endChapterId: "1",
    endChapterName: "Chapter 1",
    startPage: 1,
    endPage: 1,
    startedAt: endedAt - 60_000,
    endedAt,
    durationMs: 60_000,
    chaptersSpanned,
    contentType: "MANGA",
  };
}

test("normalizes Home settings and enforces the ten-item/five-pin limits", () => {
  const value = normalizeHomeHighlightsSettings({
    itemLimit: 50,
    enabledSources: ["lastRead", "popularNow", "popularNow", "invalid"],
    popularSourceIds: ["source-a", " source-a ", "source-b"],
    pinnedMediaIds: ["a", "b", "c", "d", "e", "f", "a"],
    rotationIntervalSeconds: 6,
    ambienceMode: "unknown",
  });

  assert.equal(value.itemLimit, 10);
  assert.deepEqual(value.enabledSources, ["lastRead", "popularNow"]);
  assert.deepEqual(value.popularSourceIds, ["source-a", "source-b"]);
  assert.deepEqual(value.pinnedMediaIds, ["a", "b", "c", "d", "e"]);
  assert.equal(value.rotationIntervalSeconds, 8);
  assert.equal(value.ambienceMode, "home");
  assert.equal(normalizeHomeHighlightsSettings({ ambienceMode: "off" }).ambienceMode, "off");
  assert.equal(normalizeHomeHighlightsSettings({ ambienceMode: "home-preview" }).ambienceMode, "home");
  assert.equal(normalizeHomeHighlightsSettings({ ambienceMode: "all-title-pages" }).ambienceMode, "home");
});

test("keeps the existing Home default focused on the recent-reading feed", () => {
  const normalized = normalizeHomeHighlightsSettings(undefined);
  assert.deepEqual(normalized, DEFAULT_HOME_HIGHLIGHTS_SETTINGS);
  assert.deepEqual(normalized.enabledSources, ["lastRead"]);
});

test("pins are prioritized and a media ID is emitted only once across feeds", () => {
  const items = [manga("a"), manga("b"), manga("c")];
  const sessions = [session("a", 300), session("b", 200), session("c", 100)];
  const result = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({
      ...DEFAULT_HOME_HIGHLIGHTS_SETTINGS,
      enabledSources: ["lastRead", "latestAdded"],
      pinnedMediaIds: ["c", "a"],
      itemLimit: 10,
    }),
    libraryItems: items,
    sessions,
  });

  assert.deepEqual(result.map((entry) => entry.manga.id), ["c", "a", "b"]);
  assert.deepEqual(result.map((entry) => entry.kind), ["pinned", "pinned", "continue"]);
});

test("supports latest-added, most-read, random, Popular Now and selected-folder feeds", () => {
  const items = [manga("a", 10), manga("b", 30), manga("c", 20)];
  const sessions = [session("a", 300, 1), session("a", 200, 4), session("c", 100, 2)];
  const popular = [manga("c"), manga("b")];

  const latest = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["latestAdded"] }),
    libraryItems: items,
    sessions,
  });
  assert.deepEqual(latest.map((entry) => entry.manga.id), ["b", "c", "a"]);

  const mostRead = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["mostRead"] }),
    libraryItems: items,
    sessions,
  });
  assert.deepEqual(mostRead.map((entry) => entry.manga.id), ["a", "c"]);

  const popularResult = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["popularNow"] }),
    libraryItems: items,
    sessions,
    popularItems: popular,
  });
  assert.deepEqual(popularResult.map((entry) => entry.manga.id), ["c", "b"]);

  const randomA = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["random"] }),
    libraryItems: items,
    sessions,
    randomSeed: 42,
  });
  const randomB = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["random"] }),
    libraryItems: items,
    sessions,
    randomSeed: 42,
  });
  assert.deepEqual(randomA.map((entry) => entry.manga.id), randomB.map((entry) => entry.manga.id));

  const folder = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["library"], libraryFolderId: "folder-a" }),
    libraryItems: items,
    folderItems: [items[2], items[0]],
    sessions,
  });
  assert.deepEqual(folder.map((entry) => entry.manga.id), ["c", "a"]);
});

test("keeps recently read session metadata when a later feed adds the same title", () => {
  const result = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["latestAdded"] }),
    libraryItems: [manga("a", 10)],
    sessions: [session("a", 1234)],
  });
  assert.equal(result[0].entry?.endedAt, 1234);
});

test("deduplicates Popular results by media ID and normalized title", () => {
  const result = dedupeHomePopularItems([
    manga("a"),
    { ...manga("b"), title: "Title   A!" },
    manga("c"),
    manga("a"),
  ]);
  assert.deepEqual(result.map((entry) => entry.id), ["a", "c"]);
});

test("sorts recent reading sessions by their actual end time", () => {
  const result = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ enabledSources: ["lastRead"] }),
    libraryItems: [manga("older"), manga("newer")],
    sessions: [session("older", 100), session("newer", 900)],
  });
  assert.deepEqual(result.map((entry) => entry.manga.id), ["newer", "older"]);
});

test("does not display a pinned title after it leaves the library", () => {
  const removed = { ...manga("removed"), inLibrary: false };
  const result = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({ pinnedMediaIds: ["removed"], enabledSources: [] }),
    libraryItems: [removed],
    sessions: [],
  });
  assert.deepEqual(result, []);
});

test("deduplicates exact normalized titles across different highlight feeds", () => {
  const pinned = { ...manga("library-id"), title: "The Same Work" };
  const duplicatePopular = { ...manga("popular-id"), title: "  the same   work! " };
  const result = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({
      enabledSources: ["popularNow"],
      pinnedMediaIds: ["library-id"],
    }),
    libraryItems: [pinned],
    sessions: [],
    popularItems: [duplicatePopular],
  });
  assert.deepEqual(result.map((entry) => entry.manga.id), ["library-id"]);
  assert.equal(result[0].kind, "pinned");
});

test("uses a stable feed priority independent of checkbox selection order", () => {
  const libraryTitle = { ...manga("library-id"), title: "The Work" };
  const popularDuplicate = { ...manga("popular-id"), title: "the work!" };
  const result = buildHomeHighlightItems({
    settings: normalizeHomeHighlightsSettings({
      enabledSources: ["popularNow", "lastRead"],
    }),
    libraryItems: [libraryTitle],
    sessions: [session("library-id", 900)],
    popularItems: [popularDuplicate],
  });
  assert.deepEqual(result.map((entry) => entry.manga.id), ["library-id"]);
  assert.equal(result[0].kind, "continue");
});
