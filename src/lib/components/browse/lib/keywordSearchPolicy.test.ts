import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialKeywordRenderCount,
  KEYWORD_GROUP_RENDER_PAGE,
  KEYWORD_SEARCH_DEBOUNCE_MS,
  nextKeywordRenderCount,
} from "#lib/components/browse/lib/keywordSearchPolicy.ts";

test("renders at least twelve results per source initially, including legacy six-card snapshots", () => {
  assert.equal(KEYWORD_GROUP_RENDER_PAGE, 12);
  assert.equal(initialKeywordRenderCount(), 12);
  assert.equal(initialKeywordRenderCount(null), 12);
  assert.equal(initialKeywordRenderCount(6), 12);
  assert.equal(initialKeywordRenderCount(12), 12);
  assert.equal(initialKeywordRenderCount(24), 24);
  assert.equal(initialKeywordRenderCount(-2), 12);
});

test("expands source rails by twelve and never exceeds the loaded result count", () => {
  assert.equal(nextKeywordRenderCount(12, 50), 24);
  assert.equal(nextKeywordRenderCount(24, 26), 26);
  assert.equal(nextKeywordRenderCount(12, 12), 12);
  assert.equal(nextKeywordRenderCount(6, 19), 18);
  assert.equal(nextKeywordRenderCount(-1, 10), 10);
});

test("uses a responsive debounce that stays long enough to coalesce normal typing", () => {
  assert.equal(KEYWORD_SEARCH_DEBOUNCE_MS, 450);
  assert.ok(KEYWORD_SEARCH_DEBOUNCE_MS >= 300);
  assert.ok(KEYWORD_SEARCH_DEBOUNCE_MS <= 600);
});
