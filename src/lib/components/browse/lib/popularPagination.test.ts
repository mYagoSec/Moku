import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createPopularPageStates,
  getPopularNextPage,
  hasPopularPagesRemaining,
  setPopularPageResult,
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
