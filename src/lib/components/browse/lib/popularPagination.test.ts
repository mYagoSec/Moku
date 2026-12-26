import { test } from "node:test";
import assert from "node:assert/strict";
import {
  POPULAR_SOURCE_CONCURRENCY,
  createPopularPageStates,
  interleavePopularResults,
  shufflePopularResultsBySource,
  interleavePopularPreviewResults,
  getPopularNextPage,
  hasPopularPagesRemaining,
  setPopularPageResult,
  recordPopularPageCheckpoint,
} from "#lib/components/browse/lib/popularPagination.ts";

test("popular source pages advance independently", () => {
  const pages = createPopularPageStates(["A", "B", "C"]);
  setPopularPageResult(pages, "A", 1, true);
  setPopularPageResult(pages, "B", 1, false);
  setPopularPageResult(pages, "C", 1, true);

  assert.equal(getPopularNextPage(pages, "A"), 2);
  assert.equal(getPopularNextPage(pages, "B"), 0);
  assert.equal(getPopularNextPage(pages, "C"), 2);

  setPopularPageResult(pages, "A", 2, true);
  setPopularPageResult(pages, "C", 2, false);
  assert.equal(getPopularNextPage(pages, "A"), 3);
  assert.equal(getPopularNextPage(pages, "B"), 0);
  assert.equal(getPopularNextPage(pages, "C"), 0);
});

test("exhausted popular sources never resume on later load-more rounds", () => {
  const pages = createPopularPageStates(["short", "long"]);
  setPopularPageResult(pages, "short", 1, false);
  setPopularPageResult(pages, "long", 1, true);

  // Later rounds continue only the source with a positive next page.
  assert.deepEqual(
    ["short", "long"].filter((sourceId) => getPopularNextPage(pages, sourceId) > 0),
    ["long"],
  );
  assert.equal(getPopularNextPage(pages, "short"), 0);
});

test("failed or stale page requests do not skip a source page", () => {
  const pages = createPopularPageStates(["A"]);
  // A network failure makes no setPopularPageResult call, so page 1 can retry.
  assert.equal(getPopularNextPage(pages, "A"), 1);
  assert.equal(hasPopularPagesRemaining(pages), true);
  setPopularPageResult(pages, "A", 2, true); // stale response
  assert.equal(getPopularNextPage(pages, "A"), 1);
  setPopularPageResult(pages, "A", 1, true);
  assert.equal(getPopularNextPage(pages, "A"), 2);
});

test("global popular availability reflects any source with a remaining page", () => {
  const pages = createPopularPageStates(["A", "B"]);
  assert.equal(hasPopularPagesRemaining(pages), true);
  setPopularPageResult(pages, "A", 1, false);
  assert.equal(hasPopularPagesRemaining(pages), true);
  setPopularPageResult(pages, "B", 1, false);
  assert.equal(hasPopularPagesRemaining(pages), false);
});

test("popular page state handles invalid page seeds", () => {
  assert.deepEqual([...createPopularPageStates(["A"], 0)], [["A", 1]]);
  assert.deepEqual([...createPopularPageStates(["A"], 2)], [["A", 2]]);
});


test("popular results are interleaved fairly without changing each source's order", () => {
  assert.deepEqual(interleavePopularResults([
    { sourceId: "fast", items: ["f1", "f2", "f3"] },
    { sourceId: "short", items: ["s1"] },
    { sourceId: "other", items: ["o1", "o2"] },
  ]), ["f1", "s1", "o1", "f2", "o2", "f3"]);
});

test("progressive popular results publish up to six items per responding source", () => {
  assert.deepEqual(interleavePopularPreviewResults([
    { sourceId: "fast", items: ["f1", "f2", "f3", "f4", "f5", "f6", "f7"] },
    { sourceId: "waiting", items: [] },
    { sourceId: "other", items: ["o1", "o2", "o3"] },
  ]), ["f1", "o1", "f2", "o2", "f3", "o3", "f4", "f5", "f6"]);

  // A single fast source cannot publish more than the preview cap before peers respond.
  assert.deepEqual(interleavePopularPreviewResults([
    { sourceId: "only", items: ["1", "2", "3", "4", "5", "6", "7", "8"] },
  ]), ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(interleavePopularPreviewResults([]), []);
});

test("popular interleaving handles empty sources and empty batches", () => {
  assert.deepEqual(interleavePopularResults([]), []);
  assert.deepEqual(interleavePopularResults([
    { sourceId: "empty", items: [] },
    { sourceId: "only", items: ["x"] },
  ]), ["x"]);
});

test("popular checkpoints commit each completed source page and retain full pending rows", () => {
  const checkpoint = {
    nextPageBySource: createPopularPageStates(["fast", "slow"]),
    pageCountBySource: new Map<string, number>(),
    pendingItemsBySource: new Map<string, string[]>(),
  };

  assert.equal(recordPopularPageCheckpoint(checkpoint, "fast", 1, true, ["f1", "f2"]), true);
  assert.equal(getPopularNextPage(checkpoint.nextPageBySource, "fast"), 2);
  assert.equal(checkpoint.pageCountBySource.get("fast"), 1);
  assert.deepEqual(checkpoint.pendingItemsBySource.get("fast"), ["f1", "f2"]);

  // A source can be saved while another source in the same fan-out is still pending.
  assert.equal(getPopularNextPage(checkpoint.nextPageBySource, "slow"), 1);
  assert.equal(checkpoint.pageCountBySource.has("slow"), false);

  assert.equal(recordPopularPageCheckpoint(checkpoint, "fast", 2, false, ["f3"]), true);
  assert.equal(getPopularNextPage(checkpoint.nextPageBySource, "fast"), 0);
  assert.equal(checkpoint.pageCountBySource.get("fast"), 2);
  assert.deepEqual(checkpoint.pendingItemsBySource.get("fast"), ["f1", "f2", "f3"]);
});

test("stale popular completions cannot advance cursors or mutate pending snapshots", () => {
  const checkpoint = {
    nextPageBySource: createPopularPageStates(["source"]),
    pageCountBySource: new Map<string, number>(),
    pendingItemsBySource: new Map<string, string[]>(),
  };

  assert.equal(recordPopularPageCheckpoint(checkpoint, "source", 2, true, ["stale"]), false);
  assert.equal(getPopularNextPage(checkpoint.nextPageBySource, "source"), 1);
  assert.equal(checkpoint.pageCountBySource.size, 0);
  assert.equal(checkpoint.pendingItemsBySource.size, 0);
});


test("Popular keeps one bounded worker pool for the complete source pool", () => {
  assert.equal(POPULAR_SOURCE_CONCURRENCY, 4);
  assert.ok(POPULAR_SOURCE_CONCURRENCY > 0);
  assert.ok(POPULAR_SOURCE_CONCURRENCY <= 8);
});

test("Popular interleaves sources that previously would have landed in separate batches", () => {
  const firstSubset = [{ sourceId: "A", items: ["a1", "a2", "a3", "a4", "a5", "a6"] }];
  const secondSubset = [{ sourceId: "B", items: ["b1", "b2", "b3", "b4", "b5", "b6"] }];
  const thirdSubset = [{ sourceId: "C", items: ["c1", "c2", "c3", "c4", "c5", "c6"] }];

  // Search now waits for this full pool before publishing, so even sources
  // whose responses land after earlier worker groups are interleaved together.
  assert.deepEqual(interleavePopularResults([...firstSubset, ...secondSubset, ...thirdSubset]), [
    "a1", "b1", "c1", "a2", "b2", "c2", "a3", "b3", "c3",
    "a4", "b4", "c4", "a5", "b5", "c5", "a6", "b6", "c6",
  ]);
});

test("Popular shuffle spreads equal-sized source groups instead of creating streaks", () => {
  const items = [
    { id: "a1", source: "A" },
    { id: "a2", source: "A" },
    { id: "a3", source: "A" },
    { id: "b1", source: "B" },
    { id: "b2", source: "B" },
    { id: "b3", source: "B" },
    { id: "c1", source: "C" },
    { id: "c2", source: "C" },
    { id: "c3", source: "C" },
  ];

  const shuffled = shufflePopularResultsBySource(items, item => item.source, () => 0.5);
  assert.deepEqual(shuffled.map(item => item.id).sort(), items.map(item => item.id).sort());
  for (let index = 1; index < shuffled.length; index++) {
    assert.notEqual(
      shuffled[index - 1].source,
      shuffled[index].source,
      "equal-sized source groups should stay interleaved after shuffle",
    );
  }
});

test("Popular shuffle keeps a single-source sample complete", () => {
  const items = ["one", "two", "three", "four"];
  const shuffled = shufflePopularResultsBySource(items, () => "single", () => 0.5);
  assert.deepEqual(shuffled.slice().sort(), items.slice().sort());
  assert.equal(shuffled.length, items.length);
});
