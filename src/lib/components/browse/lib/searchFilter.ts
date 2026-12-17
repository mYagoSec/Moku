import type { Manga } from "#lib/types/index.ts";
import type { SearchResult, Extension, FilterNode, FilterInput } from "#lib/server-adapters/types.ts";
import type { Source } from "#lib/types/index.ts";
import { canonicalLang } from "#lib/core/lang.ts";
import { matchesStatus } from "./tagSearch.ts";
import type { TagMode } from "./tagSearch.ts";
import { t, type MessageKey } from "#lib/i18n/index.svelte.ts";
import { normalizeTitle, titleSimilarity } from "#lib/core/titles.ts";

/**
 * Rank a source's keyword results by title relevance without merging or
 * removing results. Exact/normalized titles win, followed by title prefixes,
 * contained phrases and conservative fuzzy matches. Stable source order is
 * retained for equal scores so extension relevance remains the tie-breaker.
 */
export function rankSearchResultsByTitle<T extends { title: string }>(
  results: readonly T[],
  query: string,
): T[] {
  const normalizedQuery = normalizeTitle(query);
  if (!normalizedQuery) return [...results];

  const score = (title: string): number => {
    const normalizedTitle = normalizeTitle(title);
    if (!normalizedTitle) return 0;
    if (normalizedTitle === normalizedQuery) return 100;
    if (normalizedTitle.startsWith(normalizedQuery)) return 80;
    if ((` ${normalizedTitle} `).includes(` ${normalizedQuery} `)) return 70;
    if (normalizedTitle.includes(normalizedQuery)) return 60;

    const wordSimilarity = titleSimilarity(query, title);
    const editSimilarity = editSimilarityRatio(normalizedQuery, normalizedTitle);
    const similarity = Math.max(wordSimilarity, editSimilarity);
    return similarity >= 0.55 ? 30 + similarity : 0;
  };

  return results
    .map((item, index) => ({ item, index, score: score(item.title) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}

function editSimilarityRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  const longest = Math.max(a.length, b.length);
  const shortest = Math.min(a.length, b.length);
  if (shortest < 3 || longest - shortest > Math.ceil(longest * 0.4)) return 0;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  let current = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    let rowMinimum = current[0];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      rowMinimum = Math.min(rowMinimum, current[j]);
    }
    if (rowMinimum > Math.ceil(longest * 0.45)) return 0;
    [previous, current] = [current, previous];
  }
  return 1 - previous[b.length] / longest;
}

export const PAGE_SIZE     = 50;
export const INITIAL_PAGES = 3;
export const MAX_SOURCES   = 12;
export const CONCURRENCY   = 4;

export function parseTags(f: string): string[] {
  return f.split("+").map((x) => x.trim()).filter(Boolean);
}

export function tagsLabel(tags: string[]): string {
  if (tags.length === 1) return tags[0];
  return t("browse.genre.tagList", { list: tags.slice(0, -1).join(", "), last: tags[tags.length - 1] });
}

export async function runConcurrent<T>(
  items:  T[],
  fn:     (item: T) => Promise<void>,
  signal: AbortSignal,
): Promise<void> {
  let i = 0;
  async function worker() {
    while (i < items.length) {
      if (signal.aborted) return;
      await fn(items[i++]).catch(() => {});
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
}

export { buildTagSearchPlans, isNativeTagFilterAuthoritative, type TagMode, type TagSearchPlan } from "./tagSearch.ts";

export interface CachedManga {
  id:            string;
  title:         string;
  thumbnailUrl:  string;
  inLibrary:     boolean;
  status:        string;
  genre:         string[];
  lowerGenres:   string[];
  sourceId:      string;
  sourceEntryId: string;
  genreEnriched: boolean;
}

export const COMMON_GENRES = [
  "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Romance",
  "Sci-Fi", "Slice of Life", "Horror", "Mystery", "Thriller", "Sports",
  "Supernatural", "Mecha", "Historical", "Psychological", "School Life",
  "Shounen", "Seinen", "Josei", "Shoujo", "Isekai", "Martial Arts",
  "Magic", "Music", "Cooking", "Medical", "Military", "Harem", "Ecchi",
] as const;

export const MANGA_STATUSES: { value: string; label: MessageKey }[] = [
  { value: "ONGOING",   label: "browse.status.ongoing"   },
  { value: "COMPLETED", label: "browse.status.completed" },
  { value: "HIATUS",    label: "browse.status.hiatus"    },
  { value: "ABANDONED", label: "browse.status.abandoned" },
  { value: "UNKNOWN",   label: "common.unknown"         },
];

export { matchesAllTags, matchesTagMode, matchesStatus, needsTagSearchDetails, matchesTagSearchResult, takeFairSourceTasks } from "./tagSearch.ts";

export function buildGenreFilterInputs(
  nodes: FilterNode[],
  genres: string[],
): { inputs: FilterInput[]; matched: number } {
  const want = new Set(genres.map((g) => g.toLowerCase()));
  let matched = 0;
  const walk = (list: FilterNode[]): FilterInput[] => {
    const out: FilterInput[] = [];
    for (const n of list) {
      if (n.__typename === "GroupFilter") {
        const kids = walk(n.children);
        if (kids.length) out.push({ name: n.name, group: { children: kids } });
      } else if (n.__typename === "TriStateFilter" && want.has(n.name.toLowerCase())) {
        out.push({ name: n.name, tristate: { state: 1 } });
        matched++;
      } else if (n.__typename === "CheckBoxFilter" && want.has(n.name.toLowerCase())) {
        out.push({ name: n.name, checkbox: { state: true } });
        matched++;
      }
    }
    return out;
  };
  return { inputs: walk(nodes), matched };
}

export function filterSourceCache(
  sourceCache: Map<string, CachedManga>,
  tags:        string[],
  mode:        TagMode,
  statuses:    string[],
  _settings?: unknown,
): CachedManga[] {
  return [...sourceCache.values()].filter((m) => {
    const statusMatch = matchesStatus(m, statuses);

    let genreMatch = true;
    if (tags.length > 0) {
      const lower = m.lowerGenres;
      genreMatch = mode === "AND"
        ? tags.every((tag) => lower.some((g) => g.includes(tag.toLowerCase())))
        : tags.some((tag)  => lower.some((g) => g.includes(tag.toLowerCase())));
    }

    return statusMatch && genreMatch;
  });
}

export function toCachedManga(
  m:     { id: string; sourceEntryId?: string; title: string; thumbnailUrl: string | null; inLibrary: boolean; genres?: string[]; status?: string | null },
  srcId: string,
): CachedManga {
  const genre = m.genres ?? [];
  return {
    id:            m.id,
    title:         m.title,
    thumbnailUrl:  m.thumbnailUrl ?? "",
    inLibrary:     m.inLibrary,
    status:        m.status ?? "UNKNOWN",
    genre,
    lowerGenres:   genre.map((g) => g.toLowerCase()),
    sourceId:      srcId,
    sourceEntryId: m.sourceEntryId ?? "",
    genreEnriched: genre.length > 0,
  };
}

export function toBrowseManga(
  r: SearchResult,
  extensionId: string,
  sourceId?: string,
  contentType?: "MANGA" | "NOVEL" | "ANIME",
): Manga {
  return {
    id:             r.id,
    title:          r.title,
    thumbnailUrl:   r.thumbnailUrl || r.metadata?.coverUrl || "",
    inLibrary:      r.inLibrary,
    status:         r.status ?? undefined,
    genre:          r.genres,
    contentType,
    sourceId:       sourceId ?? extensionId,
    sourceEntryId:  r.externalId,
    extensionId,
    metadata:       r.metadata?.coverUrl ? { coverUrl: r.metadata.coverUrl } : undefined,
  };
}

export function coverFirst<T extends { thumbnailUrl?: string | null; metadata?: { coverUrl?: string | null } | null }>(list: T[]): T[] {
  const has = (m: T) => !!(m.thumbnailUrl || m.metadata?.coverUrl);
  return [...list].sort((a, b) => (has(a) ? 0 : 1) - (has(b) ? 0 : 1));
}

export function toSource(e: Extension): Source {
  return {
    id:             e.id,
    name:           e.name,
    lang:           canonicalLang(e.lang),
    displayName:    e.displayName,
    iconUrl:        e.iconUrl ?? "",
    isNsfw:         e.isNsfw,
    isConfigurable: false,

    supportsLatest: e.supportsLatest,
    contentType:    e.contentType,
    extension: { packageName: e.packageName },
  };
}
