import type { Manga } from "#lib/types/manga.ts";
import type { ReadSession } from "#lib/types/history.ts";

export type HomeHighlightSource =
  | "lastRead"
  | "latestAdded"
  | "popularNow"
  | "random"
  | "mostRead"
  | "library";

export type HomeAmbienceMode = "off" | "home" | "home-preview" | "all-title-pages";

export interface HomeHighlightsSettings {
  itemLimit: number;
  enabledSources: HomeHighlightSource[];
  popularSourceIds: string[];
  libraryFolderId: string | null;
  pinnedMediaIds: string[];
  rotationIntervalSeconds: number;
  ambienceMode: HomeAmbienceMode;
}

export interface HomeHighlightItem {
  manga: Manga;
  kind: "continue" | "pinned" | "featured";
  entry: ReadSession | null;
}

export const HOME_HIGHLIGHT_SOURCES: readonly HomeHighlightSource[] = [
  "lastRead",
  "latestAdded",
  "popularNow",
  "random",
  "mostRead",
  "library",
];

export const HOME_AMBIENCE_MODES: readonly HomeAmbienceMode[] = [
  "off",
  "home",
  "home-preview",
  "all-title-pages",
];

export const HOME_HIGHLIGHT_PIN_LIMIT = 5;
export const HOME_HIGHLIGHT_ITEM_LIMIT = 10;

export const DEFAULT_HOME_HIGHLIGHTS_SETTINGS: HomeHighlightsSettings = {
  itemLimit: HOME_HIGHLIGHT_ITEM_LIMIT,
  enabledSources: ["lastRead"],
  popularSourceIds: [],
  libraryFolderId: null,
  pinnedMediaIds: [],
  rotationIntervalSeconds: 8,
  ambienceMode: "home",
};

function uniqueStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const normalized = item.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function normalizeHomeHighlightsSettings(value: unknown): HomeHighlightsSettings {
  const input = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};

  const requestedSources = Array.isArray(input.enabledSources)
    ? input.enabledSources.filter((source): source is HomeHighlightSource =>
        typeof source === "string" && HOME_HIGHLIGHT_SOURCES.includes(source as HomeHighlightSource))
    : [...DEFAULT_HOME_HIGHLIGHTS_SETTINGS.enabledSources];

  const rawLimit = Number(input.itemLimit);
  const itemLimit = Number.isFinite(rawLimit)
    ? Math.min(HOME_HIGHLIGHT_ITEM_LIMIT, Math.max(1, Math.trunc(rawLimit)))
    : HOME_HIGHLIGHT_ITEM_LIMIT;

  const allowedIntervals = [0, 5, 8, 10, 15, 30];
  const requestedInterval = Number(input.rotationIntervalSeconds);
  const rotationIntervalSeconds = allowedIntervals.includes(requestedInterval)
    ? requestedInterval
    : DEFAULT_HOME_HIGHLIGHTS_SETTINGS.rotationIntervalSeconds;

  const ambienceMode = HOME_AMBIENCE_MODES.includes(input.ambienceMode as HomeAmbienceMode)
    ? input.ambienceMode as HomeAmbienceMode
    : DEFAULT_HOME_HIGHLIGHTS_SETTINGS.ambienceMode;

  const folderId = typeof input.libraryFolderId === "string" && input.libraryFolderId.trim()
    ? input.libraryFolderId.trim()
    : null;

  return {
    itemLimit,
    enabledSources: [...new Set(requestedSources)],
    popularSourceIds: uniqueStrings(input.popularSourceIds),
    libraryFolderId: folderId,
    pinnedMediaIds: uniqueStrings(input.pinnedMediaIds).slice(0, HOME_HIGHLIGHT_PIN_LIMIT),
    rotationIntervalSeconds,
    ambienceMode,
  };
}

function sessionToManga(session: ReadSession): Manga {
  return {
    id: session.mangaId,
    title: session.mangaTitle,
    thumbnailUrl: session.thumbnailUrl,
    inLibrary: false,
    contentType: session.contentType,
  };
}

function normalizedHomeTitleKey(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/[\s\p{P}\p{S}]+/gu, " ").trim();
}

function stableHash(value: string, seed: number): number {
  let hash = (0x811c9dc5 ^ (seed >>> 0)) >>> 0;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function stableRandomOrder(items: readonly Manga[], seed: number): Manga[] {
  return [...items].sort((a, b) =>
    stableHash(a.id, seed) - stableHash(b.id, seed) || a.id.localeCompare(b.id));
}

function addedTimestamp(manga: Manga): number {
  if (typeof manga.addedAt === "number" && Number.isFinite(manga.addedAt)) return manga.addedAt;
  if (manga.inLibraryAt) {
    const parsed = Date.parse(manga.inLibraryAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * Builds the visible Home rail from already available local state and the
 * optional Popular snapshot. It never performs I/O and never fetches chapters.
 */
export function buildHomeHighlightItems(input: {
  settings: HomeHighlightsSettings;
  libraryItems: readonly Manga[];
  folderItems?: readonly Manga[];
  sessions: readonly ReadSession[];
  popularItems?: readonly Manga[];
  randomSeed?: number;
}): HomeHighlightItem[] {
  const settings = normalizeHomeHighlightsSettings(input.settings);
  const limit = settings.itemLimit;
  const library = input.libraryItems.filter((manga) => manga.inLibrary);
  const libraryById = new Map(input.libraryItems.map((manga) => [manga.id, manga]));
  const latestSessionById = new Map<string, ReadSession>()
  const readCounts = new Map<string, number>()
  const sessionsNewestFirst = [...input.sessions].sort((a, b) => b.endedAt - a.endedAt)

  for (const session of sessionsNewestFirst) {
    if (!latestSessionById.has(session.mangaId)) latestSessionById.set(session.mangaId, session);
    readCounts.set(
      session.mangaId,
      (readCounts.get(session.mangaId) ?? 0) + Math.max(1, session.chaptersSpanned || 1),
    );
  }

  const result: HomeHighlightItem[] = [];
  const seen = new Set<string>();
  const seenTitles = new Set<string>();

  const add = (candidate: Manga | undefined, kind: HomeHighlightItem["kind"]) => {
    if (!candidate || !candidate.id || seen.has(candidate.id) || result.length >= limit) return;
    const titleKey = normalizedHomeTitleKey(candidate.title);
    if (titleKey && seenTitles.has(titleKey)) return;
    seen.add(candidate.id);
    if (titleKey) seenTitles.add(titleKey);
    result.push({
      manga: candidate,
      kind,
      entry: latestSessionById.get(candidate.id) ?? null,
    });
  };

  for (const id of settings.pinnedMediaIds) {
    const pinned = libraryById.get(id)
    if (pinned?.inLibrary) add(pinned, "pinned")
  }

  for (const source of HOME_HIGHLIGHT_SOURCES) {
    if (!settings.enabledSources.includes(source)) continue;
    if (result.length >= limit) break;
    switch (source) {
      case "lastRead": {
        for (const session of sessionsNewestFirst) {
          add(libraryById.get(session.mangaId) ?? sessionToManga(session), "continue");
          if (result.length >= limit) break;
        }
        break;
      }
      case "latestAdded": {
        const ordered = [...library].sort((a, b) =>
          addedTimestamp(b) - addedTimestamp(a) || a.title.localeCompare(b.title));
        for (const manga of ordered) {
          add(manga, "featured");
          if (result.length >= limit) break;
        }
        break;
      }
      case "popularNow": {
        for (const manga of input.popularItems ?? []) {
          add(libraryById.get(manga.id) ?? manga, "featured");
          if (result.length >= limit) break;
        }
        break;
      }
      case "random": {
        for (const manga of stableRandomOrder(library, input.randomSeed ?? 1)) {
          add(manga, "featured");
          if (result.length >= limit) break;
        }
        break;
      }
      case "mostRead": {
        const ordered = [...readCounts.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
        for (const [id] of ordered) {
          const libraryManga = libraryById.get(id)
          const matchingSession = sessionsNewestFirst.find((session) => session.mangaId === id)
          const candidate = libraryManga ?? (matchingSession ? sessionToManga(matchingSession) : undefined)
          add(candidate, "featured");
          if (result.length >= limit) break;
        }
        break;
      }
      case "library": {
        const items = settings.libraryFolderId
          ? input.folderItems ?? []
          : library;
        for (const manga of items) {
          add(manga, "featured");
          if (result.length >= limit) break;
        }
        break;
      }
    }
  }

  return result;
}

/** Drop cross-source duplicates before the Home cache is published. */
export function dedupeHomePopularItems(items: readonly Manga[]): Manga[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const result: Manga[] = [];

  for (const manga of items) {
    const id = manga.id.trim();
    const title = manga.title.trim().toLocaleLowerCase().replace(/[\s\p{P}\p{S}]+/gu, " ").trim();
    if (!id || seenIds.has(id) || (title && seenTitles.has(title))) continue;
    seenIds.add(id);
    if (title) seenTitles.add(title);
    result.push(manga);
  }

  return result;
}
