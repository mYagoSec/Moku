import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  clearSourceBrowseSnapshot,
  clearTagSearchSnapshot,
  readSourceBrowseSnapshot,
  readTagSearchSnapshot,
  saveSourceBrowseSnapshot,
  saveTagSearchSnapshot,
  type SourceBrowseSnapshot,
  type TagSearchSnapshot,
} from "#lib/components/browse/lib/searchTabSessions.ts";

const source = () => ({
  id: "source-a", name: "Source A", displayName: "Source A", lang: "en",
  iconUrl: "", isNsfw: false, isConfigurable: false, supportsLatest: true,
  contentType: "MANGA" as const,
});
const manga = (id: string) => ({ id, title: id, thumbnailUrl: "", inLibrary: false });

const tagSample = (): TagSearchSnapshot => ({
  activeTags: ["Action", "Comedy"], activeStatuses: ["ONGOING"], mode: "OR",
  tagFilter: "Act", results: [manga("tag-a")], page: 3, hasMore: true,
  sourceErrors: ["Source B"], metadataFailures: 2, unverifiedResults: 4,
  searchPending: true, loadingMore: true, resultScrollTop: 720, sidebarScrollTop: 190,
});

const sourceSample = (): SourceBrowseSnapshot => ({
  source: source(), selectedLang: "en", results: [manga("source-a")],
  browseType: "SEARCH", browseQuery: "Naruto ", submittedQuery: "Naruto",
  hasNextPage: true, currentPage: 4, browseError: null, loadMoreError: "temporary error",
  filterNodes: [{ __typename: "TriStateFilter", name: "Genre", state: 1 }],
  appliedFilters: [{ name: "Genre", tristate: { state: 1 } }],
  filterPanelOpen: true, filterError: null, filterLoadPending: false,
  browsePending: true, loadingMore: true,
  resultScrollTop: 880, sidebarScrollTop: 240, filterPanelScrollTop: 70,
  savedSearchName: "Naruto ongoing", editingSavedSearchId: null, editingSavedSearchName: "",
});

afterEach(() => { clearTagSearchSnapshot(); clearSourceBrowseSnapshot(); });

test("Tag snapshot retains filters, pages, pending work and scroll positions", () => {
  saveTagSearchSnapshot(tagSample());
  const restored = readTagSearchSnapshot();
  assert.ok(restored);
  assert.deepEqual(restored.activeTags, ["Action", "Comedy"]);
  assert.deepEqual(restored.activeStatuses, ["ONGOING"]);
  assert.equal(restored.mode, "OR");
  assert.equal(restored.page, 3);
  assert.equal(restored.loadingMore, true);
  assert.equal(restored.results[0].id, "tag-a");
  assert.equal(restored.resultScrollTop, 720);
  assert.equal(restored.sidebarScrollTop, 190);
});

test("Tag snapshots are defensive and empty-filter searches are not retained", () => {
  saveTagSearchSnapshot(tagSample());
  const restored = readTagSearchSnapshot();
  assert.ok(restored);
  restored.activeTags.push("Romance");
  restored.results.push(manga("mutated"));
  assert.equal(readTagSearchSnapshot()?.activeTags.length, 2);
  assert.equal(readTagSearchSnapshot()?.results.length, 1);
  saveTagSearchSnapshot({ ...tagSample(), activeTags: [], activeStatuses: [] });
  assert.equal(readTagSearchSnapshot(), null);
});

test("Source snapshot restores source, native filters, pagination, pending work and scroll", () => {
  saveSourceBrowseSnapshot(sourceSample());
  const restored = readSourceBrowseSnapshot("source-a", "Naruto");
  assert.ok(restored);
  assert.equal(restored.source.id, "source-a");
  assert.equal(restored.currentPage, 4);
  assert.equal(restored.browsePending, true);
  assert.equal(restored.loadingMore, true);
  assert.deepEqual(restored.appliedFilters, [{ name: "Genre", tristate: { state: 1 } }]);
  assert.equal(restored.resultScrollTop, 880);
  assert.equal(restored.sidebarScrollTop, 240);
  assert.equal(restored.filterPanelScrollTop, 70);
});

test("Source snapshot rejects stale URL source/query but ignores unrelated query when no source is explicit", () => {
  saveSourceBrowseSnapshot(sourceSample());
  assert.equal(readSourceBrowseSnapshot("source-b", "Naruto"), null);
  assert.equal(readSourceBrowseSnapshot("source-a", "One Piece"), null);
  assert.ok(readSourceBrowseSnapshot("source-a", " Naruto "));
  // When Source was entered manually, URL q may still belong to the previous Keyword tab.
  assert.ok(readSourceBrowseSnapshot("", "One Piece"));
  assert.ok(readSourceBrowseSnapshot());
});

test("Source snapshots are defensive across nested filters and result rows", () => {
  saveSourceBrowseSnapshot(sourceSample());
  const restored = readSourceBrowseSnapshot();
  assert.ok(restored);
  restored.filterNodes[0] = { __typename: "HeaderFilter", name: "changed" };
  restored.results.push(manga("mutated"));
  assert.equal(readSourceBrowseSnapshot()?.filterNodes[0].__typename, "TriStateFilter");
  assert.equal(readSourceBrowseSnapshot()?.results.length, 1);
});


import {
  clearPopularResultsSnapshot,
  clearPopularViewSnapshot,
  readPopularResultsSnapshot,
  readPopularViewSnapshot,
  savePopularResultsSnapshot,
  savePopularViewSnapshot,
  type PopularResultsSnapshot,
  type PopularViewSnapshot,
} from "#lib/components/browse/lib/searchTabSessions.ts";

const popularResultsSample = (): PopularResultsSnapshot => ({
  results: [manga("popular-a")],
  sourcePool: [source()],
  sourceCursor: 1,
  nextPageBySource: [["source-a", 4]],
  pendingItemsBySource: [["source-a", [manga("popular-a"), manga("popular-b")]]],
  pageCountBySource: [["source-a", 1]],
  exhausted: false,
  resumePending: true,
});

const popularViewSample = (): PopularViewSnapshot => ({
  renderCount: 72,
  shuffled: true,
  shuffledIds: ["popular-a", "popular-b", "popular-c"],
  scrollTop: 640,
});

test("Popular results snapshot preserves per-source cursors and in-flight resume state", () => {
  savePopularResultsSnapshot(popularResultsSample());
  const restored = readPopularResultsSnapshot();
  assert.ok(restored);
  assert.equal(restored.sourceCursor, 1);
  assert.deepEqual(restored.nextPageBySource, [["source-a", 4]]);
  assert.deepEqual(restored.pendingItemsBySource, [["source-a", [manga("popular-a"), manga("popular-b")]]]);
  assert.deepEqual(restored.pageCountBySource, [["source-a", 1]]);
  assert.equal(restored.resumePending, true);
  assert.equal(restored.results[0].id, "popular-a");
});

test("Popular results snapshots return defensive copies", () => {
  savePopularResultsSnapshot(popularResultsSample());
  const restored = readPopularResultsSnapshot();
  assert.ok(restored);
  restored.results.push(manga("mutated"));
  restored.nextPageBySource.push(["source-b", 1]);
  restored.pendingItemsBySource?.[0][1].push(manga("mutated-pending"));
  restored.pageCountBySource?.push(["source-b", 1]);
  assert.equal(readPopularResultsSnapshot()?.results.length, 1);
  assert.deepEqual(readPopularResultsSnapshot()?.nextPageBySource, [["source-a", 4]]);
  assert.deepEqual(readPopularResultsSnapshot()?.pendingItemsBySource, [["source-a", [manga("popular-a"), manga("popular-b")]]]);
  assert.deepEqual(readPopularResultsSnapshot()?.pageCountBySource, [["source-a", 1]]);
});

test("Popular view snapshot preserves shuffle order, rendered count and scroll", () => {
  savePopularViewSnapshot(popularViewSample());
  const restored = readPopularViewSnapshot();
  assert.ok(restored);
  assert.equal(restored.renderCount, 72);
  assert.equal(restored.shuffled, true);
  assert.deepEqual(restored.shuffledIds, ["popular-a", "popular-b", "popular-c"]);
  assert.equal(restored.scrollTop, 640);
  restored.shuffledIds.reverse();
  assert.deepEqual(readPopularViewSnapshot()?.shuffledIds, ["popular-a", "popular-b", "popular-c"]);
});

afterEach(() => {
  clearPopularResultsSnapshot();
  clearPopularViewSnapshot();
});
