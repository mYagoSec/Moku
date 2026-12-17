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
