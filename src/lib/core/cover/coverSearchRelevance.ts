const STOP_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to",
  "da", "das", "de", "do", "dos", "e", "em", "na", "nas", "no", "nos", "ou", "para", "por",
]);

function normalizeTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\p{M}]/gu, "")
    .toLowerCase()
    .replace(/['’]s\\b/g, "")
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
  const titleTokens = new Set(normalizedTitle.split(" "));

  if (requiredTokens.every(token => titleTokens.has(token))) return 0.9;
  return 0;
}
