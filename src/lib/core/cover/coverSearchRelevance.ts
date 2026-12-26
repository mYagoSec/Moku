const STOP_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to",
  "da", "das", "de", "do", "dos", "e", "em", "na", "nas", "no", "nos", "ou", "para", "por",
]);

function normalizeTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\p{M}]/gu, "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Returns a bounded relevance score for a cover-search result.
 * Zero means the result should be excluded rather than shown as a possible cover.
 */
export function scoreCoverSearchTitle(query: string, title: string): number {
  const normalizedQuery = normalizeTitle(query);
  const normalizedTitle = normalizeTitle(title);
  if (!normalizedQuery || !normalizedTitle) return 0;

  if (normalizedTitle === normalizedQuery) return 1;
  if (normalizedTitle.startsWith(`${normalizedQuery} `)) return 0.98;
  if (` ${normalizedTitle} `.includes(` ${normalizedQuery} `)) return 0.96;

  const queryTokens = normalizedQuery.split(" ");
  const meaningfulTokens = queryTokens.filter(token => !STOP_WORDS.has(token));
  const requiredTokens = meaningfulTokens.length > 0 ? meaningfulTokens : queryTokens;
  const titleTokens = normalizedTitle.split(" ");

  // Search terms must appear in the same order. Allow up to two intervening
  // title words per step (e.g. "Beginning the End" → "The Beginning After the End"),
  // but never accept a result merely because all words appear in a different order.
  let cursor = 0;
  let skippedWords = 0;
  for (const token of requiredTokens) {
    let match = -1;
    for (let i = cursor; i < titleTokens.length; i++) {
      if (titleTokens[i] === token) {
        match = i;
        break;
      }
    }
    if (match < 0) return 0;

    const gap = match - cursor;
    if (gap > 2) return 0;
    skippedWords += gap;
    cursor = match + 1;
  }

  return Math.max(0.78, 0.9 - skippedWords * 0.03);
}
