import type { SearchHistoryEntry } from "#lib/types/settings.ts";

export const SEARCH_HISTORY_LIMIT = 12;

function searchKey(query: string): string {
  return query.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

export function normalizeSearchHistory(value: unknown): SearchHistoryEntry[] {
  if (!Array.isArray(value)) return [];

  const normalized: SearchHistoryEntry[] = [];
  const seen = new Set<string>();

  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw as Record<string, unknown>;
    if (typeof entry.query !== "string") continue;

    const query = entry.query.trim();
    const key = searchKey(query);
    if (!key || seen.has(key)) continue;

    const createdAt = typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt)
      ? Math.max(0, entry.createdAt)
      : 0;

    seen.add(key);
    normalized.push({ query, createdAt });
    if (normalized.length >= SEARCH_HISTORY_LIMIT) break;
  }

  return normalized;
}

export function recordSearchHistory(
  current: unknown,
  query: string,
  createdAt = Date.now(),
): SearchHistoryEntry[] {
  const trimmed = query.trim();
  const key = searchKey(trimmed);
  if (!key) return normalizeSearchHistory(current);

  const timestamp = Number.isFinite(createdAt) ? Math.max(0, createdAt) : Date.now();
  const previous = normalizeSearchHistory(current).filter((entry) => searchKey(entry.query) !== key);
  return [{ query: trimmed, createdAt: timestamp }, ...previous].slice(0, SEARCH_HISTORY_LIMIT);
}
