import { test } from "node:test";
import assert from "node:assert/strict";
import {
  horizontalRailScrollLeft,
  shouldShowKeywordSource,
  shouldStartHorizontalRailDrag,
  summarizeKeywordSourceStates,
} from "#lib/components/browse/lib/searchRails.ts";

test("only-with-results shows only completed successful sources with matches", () => {
  assert.equal(shouldShowKeywordSource(true, 0, true), false);
  assert.equal(shouldShowKeywordSource(true, 1, true), false);
  assert.equal(shouldShowKeywordSource(true, 0, false), false);
  assert.equal(shouldShowKeywordSource(true, 1, false), true);
  assert.equal(shouldShowKeywordSource(true, 4, false, "Cloudflare"), false);
  assert.equal(shouldShowKeywordSource(true, 0, false, "Cloudflare"), false);
  assert.equal(shouldShowKeywordSource(false, 0, false, "Cloudflare"), true);
  assert.equal(shouldShowKeywordSource(false, 0, true), true);
});

test("horizontal rail drag requires a small pointer movement threshold", () => {
  assert.equal(shouldStartHorizontalRailDrag(120, 123), false);
  assert.equal(shouldStartHorizontalRailDrag(120, 125), true);
  assert.equal(shouldStartHorizontalRailDrag(120, 115), true);
});

test("dragging the mouse moves only the active rail and clamps its left edge", () => {
  assert.equal(horizontalRailScrollLeft(300, 100, 150), 250);
  assert.equal(horizontalRailScrollLeft(300, 150, 100), 350);
  assert.equal(horizontalRailScrollLeft(10, 100, 200), 0);
});


test("summarizes loading, empty, failed and successful keyword sources separately", () => {
  const summary = summarizeKeywordSourceStates([
    { loading: true, error: null, mangas: [] },
    { loading: false, error: null, mangas: [{ id: "a" }] },
    { loading: false, error: null, mangas: [] },
    { loading: false, error: "Cloudflare", mangas: [] },
  ]);

  assert.deepEqual(summary, {
    total: 4,
    completed: 3,
    loading: 1,
    failed: 1,
    withResults: 1,
    empty: 1,
  });
});

test("keeps a source with partial results counted as both useful and failed", () => {
  const summary = summarizeKeywordSourceStates([
    { loading: false, error: "Next page timed out", mangas: [{ id: "a" }, { id: "b" }] },
  ]);

  assert.equal(summary.withResults, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.empty, 0);
});
