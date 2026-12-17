import type { Manga, Source } from "#lib/types/index.ts";

export interface KeywordSearchRow {
  source: Source;
  mangas: Manga[];
  loading: boolean;
  error: string | null;
  page: number;
  hasMore: boolean;
}

export interface KeywordSearchSnapshot {
  query: string;
  localQuery: string;
  results: KeywordSearchRow[];
  showAdvanced: boolean;
  selectedLangs: string[];
  renderCount: number;
  scrollTop: number;
}

let savedSnapshot: KeywordSearchSnapshot | null = null;

/** Keep global keyword-search navigation state in memory while a full entry is open. */
export function saveKeywordSearchSnapshot(snapshot: KeywordSearchSnapshot): void {
  const normalizedQuery = snapshot.query.trim();
  if (!normalizedQuery || snapshot.localQuery.trim() !== normalizedQuery) {
    savedSnapshot = null;
    return;
  }

  savedSnapshot = {
    ...snapshot,
    query: normalizedQuery,
    selectedLangs: [...snapshot.selectedLangs],
    results: snapshot.results.map((row) => ({
      ...row,
      mangas: [...row.mangas],
    })),
  };
}

/** Return a defensive copy only for the query that was originally captured. */
export function readKeywordSearchSnapshot(query: string): KeywordSearchSnapshot | null {
  const normalizedQuery = query.trim();
  if (!normalizedQuery || !savedSnapshot) return null;
  if (savedSnapshot.query !== normalizedQuery) {
    savedSnapshot = null;
    return null;
  }

  return {
    ...savedSnapshot,
    selectedLangs: [...savedSnapshot.selectedLangs],
    results: savedSnapshot.results.map((row) => ({
      ...row,
      mangas: [...row.mangas],
    })),
  };
}

export function clearKeywordSearchSnapshot(): void {
  savedSnapshot = null;
}
