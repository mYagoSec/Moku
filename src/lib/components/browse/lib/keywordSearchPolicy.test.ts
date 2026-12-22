import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialKeywordRenderCount,
  POPULAR_INITIAL_RENDER_COUNT,
  POPULAR_COVER_HIGH_PRIORITY_COUNT,
  popularCoverPriority,
  KEYWORD_COVER_HIGH_PRIORITY_COUNT,
  keywordCoverPriority,
  KEYWORD_GROUP_RENDER_PAGE,
  KEYWORD_SEARCH_DEBOUNCE_MS,
  nextKeywordRenderCount,
  renderPopularResults,
} from "#lib/components/browse/lib/keywordSearchPolicy.ts";

test("renders enough Popular cards for a wide desktop viewport without eagerly rendering the full result set", () => {
  assert.equal(POPULAR_INITIAL_RENDER_COUNT, 48);
  assert.ok(POPULAR_INITIAL_RENDER_COUNT > 13 * 3);
  assert.ok(POPULAR_INITIAL_RENDER_COUNT < 13 * 5);
});

test("renders six results per source initially and preserves already-expanded rails", () => {
  assert.equal(KEYWORD_GROUP_RENDER_PAGE, 6);
  assert.equal(initialKeywordRenderCount(), 6);
  assert.equal(initialKeywordRenderCount(null), 6);
  assert.equal(initialKeywordRenderCount(0), 6);
  assert.equal(initialKeywordRenderCount(6), 6);
  assert.equal(initialKeywordRenderCount(12), 12);
  assert.equal(initialKeywordRenderCount(24), 24);
  assert.equal(initialKeywordRenderCount(-2), 6);
});

test("expands source rails by six and never exceeds the loaded result count", () => {
  assert.equal(nextKeywordRenderCount(6, 50), 12);
  assert.equal(nextKeywordRenderCount(12, 26), 18);
  assert.equal(nextKeywordRenderCount(6, 6), 6);
  assert.equal(nextKeywordRenderCount(6, 19), 12);
  assert.equal(nextKeywordRenderCount(-1, 10), 6);
});

test("keeps the keyword debounce short while still coalescing rapid keystrokes", () => {
  assert.equal(KEYWORD_SEARCH_DEBOUNCE_MS, 220);
  assert.ok(KEYWORD_SEARCH_DEBOUNCE_MS >= 150);
  assert.ok(KEYWORD_SEARCH_DEBOUNCE_MS <= 300);
});

import { KEYWORD_SEARCH_CONCURRENCY, runKeywordTasks } from "#lib/components/browse/lib/keywordSearchPolicy.ts";

test("keyword source worker pool never exceeds its configured concurrency", async () => {
  const items = Array.from({ length: 19 }, (_, index) => index);
  let active = 0;
  let maximum = 0;
  const completed: number[] = [];
  await runKeywordTasks(items, async (item) => {
    active++;
    maximum = Math.max(maximum, active);
    await new Promise((resolve) => setTimeout(resolve, item % 3));
    completed.push(item);
    active--;
  }, new AbortController().signal);

  assert.equal(maximum, KEYWORD_SEARCH_CONCURRENCY);
  assert.deepEqual([...completed].sort((a, b) => a - b), items);
});

test("keyword source worker pool stops scheduling queued work after cancellation", async () => {
  const controller = new AbortController();
  const started: number[] = [];
  await runKeywordTasks([0, 1, 2, 3, 4, 5], async (item) => {
    started.push(item);
    if (item === 0) controller.abort();
    await Promise.resolve();
  }, controller.signal, 2);

  assert.ok(started.length <= 2);
});


test("limits high-priority Popular cover requests to the first eight cards", () => {
  assert.equal(POPULAR_COVER_HIGH_PRIORITY_COUNT, 8);
  for (let index = 0; index < POPULAR_COVER_HIGH_PRIORITY_COUNT; index++) {
    assert.equal(popularCoverPriority(index), 1, "index " + index + " should be high priority");
  }
  for (const index of [8, 9, 47, 48, 49, -1, Number.NaN, 1.5]) {
    assert.equal(popularCoverPriority(index), 0, "index " + index + " should use normal priority");
  }
});

test("limits high-priority keyword cover requests to eight cards across all source rails", () => {
  assert.equal(KEYWORD_COVER_HIGH_PRIORITY_COUNT, 8);
  const sourceRails = Array.from({ length: 20 }, () => Array.from({ length: 6 }, (_, index) => index));
  const priorities = sourceRails.flatMap((rail, sourceIndex) =>
    rail.map((_, railIndex) => keywordCoverPriority(sourceIndex * rail.length + railIndex)),
  );

  assert.equal(priorities.filter((priority) => priority > 0).length, KEYWORD_COVER_HIGH_PRIORITY_COUNT);
  assert.deepEqual(priorities.slice(0, 10), [1, 1, 1, 1, 1, 1, 1, 1, 0, 0]);
  for (const index of [-1, Number.NaN, 1.5, 120]) {
    assert.equal(keywordCoverPriority(index), 0, "index " + index + " should use normal priority");
  }
});


test("prepares image priority only for Popular cards inside the render window", () => {
  const results = Array.from({ length: 3000 }, (_, index) => ({
    id: `popular-${index}`,
    title: `Title ${index}`,
  }));

  const rendered = renderPopularResults(results, 48);

  assert.equal(rendered.length, 48);
  assert.deepEqual(
    rendered.map((manga) => manga.id),
    results.slice(0, 48).map((manga) => manga.id),
  );
  assert.deepEqual(
    rendered.slice(0, POPULAR_COVER_HIGH_PRIORITY_COUNT).map((manga) => manga._priority),
    Array(POPULAR_COVER_HIGH_PRIORITY_COUNT).fill(1),
  );
  assert.ok(rendered.slice(POPULAR_COVER_HIGH_PRIORITY_COUNT).every((manga) => manga._priority === 0));
  assert.equal("_priority" in results[0], false);
  assert.notEqual(rendered[0], results[0]);
});

test("Popular card preparation safely handles invalid and empty render limits", () => {
  const results = [{ id: "one" }, { id: "two" }];
  assert.deepEqual(renderPopularResults(results, 0), []);
  assert.deepEqual(renderPopularResults(results, Number.NaN), []);
  assert.deepEqual(renderPopularResults(results, -3), []);
  assert.equal(renderPopularResults(results, 1.9).length, 1);
});
