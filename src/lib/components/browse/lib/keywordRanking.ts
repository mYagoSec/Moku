import { normalizeTitle, titleSimilarity } from "#lib/core/titles.ts";
import { canonicalLang } from "#lib/core/lang.ts";

/**
 * Rank a source's keyword results by title relevance without merging or
 * removing results. Exact/normalized titles win, followed by title prefixes,
 * contained phrases and conservative fuzzy matches. Stable source order is
 * retained for equal scores so extension relevance remains the tie-breaker.
 */
export function rankSearchResultsByTitle<T extends { title: string; names?: readonly { name: string }[] | null }>(
  results: readonly T[],
  query: string,
): T[] {
  const normalizedQuery = normalizeTitle(query);
  if (!normalizedQuery) return [...results];

  const scoreTitle = (title: string, isAlias = false): number => {
    const normalizedTitle = normalizeTitle(title);
    if (!normalizedTitle) return 0;
    const aliasPenalty = isAlias ? 6 : 0;
    if (normalizedTitle === normalizedQuery) return 100 - aliasPenalty;
    if (normalizedTitle.startsWith(normalizedQuery)) return 80 - aliasPenalty;
    if ((` ${normalizedTitle} `).includes(` ${normalizedQuery} `)) return 70 - aliasPenalty;
    if (normalizedTitle.includes(normalizedQuery)) return 60 - aliasPenalty;

    const wordSimilarity = titleSimilarity(query, title);
    const editSimilarity = editSimilarityRatio(normalizedQuery, normalizedTitle);
    const similarity = Math.max(wordSimilarity, editSimilarity);
    return similarity >= 0.55 ? 30 + similarity - (isAlias ? 4 : 0) : 0;
  };
  const score = (item: T): number => {
    let best = scoreTitle(item.title);
    for (const alias of item.names ?? []) {
      if (alias.name) best = Math.max(best, scoreTitle(alias.name, true));
    }
    return best;
  };

  return results
    .map((item, index) => ({ item, index, score: score(item) }))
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


/**
 * Order keyword source sections by the user's explicit pin order first,
 * then by configured language priority, then by source display name.
 * Filters are applied by the caller before ordering; this never re-adds a
 * disabled source or one excluded by the selected language set.
 */
export function orderKeywordSources<T extends { id: string; lang: string; displayName: string }>(
  sources: readonly T[],
  pinnedSourceIds: readonly string[],
  languagePriority: readonly string[],
): T[] {
  const pinnedOrder = new Map<string, number>();
  for (const id of pinnedSourceIds) {
    if (!pinnedOrder.has(id)) pinnedOrder.set(id, pinnedOrder.size);
  }
  const languageOrder = new Map<string, number>();
  for (const lang of languagePriority) {
    const normalized = canonicalLang(lang);
    if (!languageOrder.has(normalized)) languageOrder.set(normalized, languageOrder.size);
  }

  return sources
    .map((source, index) => ({
      source,
      index,
      pinnedRank: pinnedOrder.get(source.id) ?? Number.MAX_SAFE_INTEGER,
      languageRank: languageOrder.get(canonicalLang(source.lang)) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) =>
      a.pinnedRank - b.pinnedRank ||
      a.languageRank - b.languageRank ||
      a.source.displayName.localeCompare(b.source.displayName) ||
      a.index - b.index
    )
    .map(({ source }) => source);
}

/**
 * Keep sources with matches first, in-flight/error sources next, and completed
 * empty sources last. The original order is stable within each section.
 */
export function orderKeywordResultGroups<T extends {
  mangas: readonly unknown[];
  loading?: boolean;
  error?: unknown;
}>(groups: readonly T[]): T[] {
  const category = (group: T): number => {
    if (group.mangas.length > 0) return 0;
    if (group.loading || group.error != null) return 1;
    return 2;
  };

  return groups
    .map((group, index) => ({ group, index, category: category(group) }))
    .sort((a, b) => a.category - b.category || a.index - b.index)
    .map(({ group }) => group);
}


/** Count results without allocating a flattened copy of all source rows. */
export function countKeywordResults<T extends { mangas: readonly unknown[] }>(
  groups: readonly T[],
): number {
  return groups.reduce((total, group) => total + group.mangas.length, 0);
}
