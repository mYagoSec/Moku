import type { FilterInput, FilterNode } from "#lib/server-adapters/types.ts";
import type { Manga, Source } from "#lib/types/index.ts";

export interface TagSearchSnapshot {
  activeTags: string[];
  activeStatuses: string[];
  mode: "AND" | "OR";
  tagFilter: string;
  results: Manga[];
  page: number;
  hasMore: boolean;
  sourceErrors: string[];
  metadataFailures: number;
  unverifiedResults: number;
  searchPending: boolean;
  loadingMore: boolean;
  resultScrollTop: number;
  sidebarScrollTop: number;
}

export interface SourceBrowseSnapshot {
  source: Source;
  selectedLang: string;
  results: Manga[];
  browseType: "POPULAR" | "LATEST" | "SEARCH";
  browseQuery: string;
  submittedQuery: string;
  hasNextPage: boolean;
  currentPage: number;
  browseError: string | null;
  loadMoreError: string | null;
  filterNodes: FilterNode[];
  appliedFilters: FilterInput[];
  filterPanelOpen: boolean;
  filterError: string | null;
  filterLoadPending: boolean;
  browsePending: boolean;
  loadingMore: boolean;
  resultScrollTop: number;
  sidebarScrollTop: number;
  filterPanelScrollTop: number;
  savedSearchName: string;
  editingSavedSearchId: string | null;
  editingSavedSearchName: string;
}

let tagSnapshot: TagSearchSnapshot | null = null;
let sourceSnapshot: SourceBrowseSnapshot | null = null;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function saveTagSearchSnapshot(snapshot: TagSearchSnapshot): void {
  if (snapshot.activeTags.length === 0 && snapshot.activeStatuses.length === 0) {
    tagSnapshot = null;
    return;
  }
  tagSnapshot = clone(snapshot);
}

export function readTagSearchSnapshot(): TagSearchSnapshot | null {
  return tagSnapshot ? clone(tagSnapshot) : null;
}

export function clearTagSearchSnapshot(): void {
  tagSnapshot = null;
}

export function saveSourceBrowseSnapshot(snapshot: SourceBrowseSnapshot): void {
  if (!snapshot.source?.id) {
    sourceSnapshot = null;
    return;
  }
  sourceSnapshot = clone(snapshot);
}

/** Match restored source/search against URL preselection when present. */
export function readSourceBrowseSnapshot(
  sourceId = "",
  submittedQuery = "",
): SourceBrowseSnapshot | null {
  if (!sourceSnapshot) return null;
  if (sourceId && sourceSnapshot.source.id !== sourceId) return null;
  if (sourceId && submittedQuery.trim() && sourceSnapshot.submittedQuery.trim() !== submittedQuery.trim()) return null;
  return clone(sourceSnapshot);
}

export function clearSourceBrowseSnapshot(): void {
  sourceSnapshot = null;
}
