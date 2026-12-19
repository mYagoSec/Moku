import { orderKeywordSources, rankSearchResultsByTitle } from "#lib/components/browse/lib/keywordRanking.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { reconcileShuffledOrder, shuffleItems } from "#lib/components/browse/lib/shuffle.ts";
import { runConcurrent } from "#lib/components/browse/lib/concurrentTasks.ts";
import { findSyncedSourceChapterStats } from "#lib/components/browse/lib/sourceChapterStats.ts";
import {
  buildTagSearchPlans,
  isNativeTagFilterAuthoritative,
  matchesAllTags,
  matchesTagMode,
  matchesStatus,
  needsTagSearchDetails,
  matchesTagSearchResult,
  takeFairSourceTasks,
} from "#lib/components/browse/lib/tagSearch.ts";

test("AND queries one candidate tag and verifies every selected tag", () => {
  const plans = buildTagSearchPlans(["Action", "Comedy", "Fantasy"], "AND");
  assert.deepEqual(plans, [{
    queryTag: "Action",
    validationTags: ["Action", "Comedy", "Fantasy"],
  }]);
});

test("OR creates one independent query per selected tag", () => {
  const plans = buildTagSearchPlans(["Action", "Comedy", "Fantasy"], "OR");
  assert.deepEqual(plans, [
    { queryTag: "Action", validationTags: ["Action"] },
    { queryTag: "Comedy", validationTags: ["Comedy"] },
    { queryTag: "Fantasy", validationTags: ["Fantasy"] },
  ]);
});

test("tag search plans remove empty and duplicate tags without changing order", () => {
  assert.deepEqual(buildTagSearchPlans([" Action ", "", "action", "Comedy"], "OR"), [
    { queryTag: "Action", validationTags: ["Action"] },
    { queryTag: "Comedy", validationTags: ["Comedy"] },
  ]);
});

test("status-only browsing has one plan that uses the popular endpoint", () => {
  assert.deepEqual(buildTagSearchPlans([], "AND"), [
    { queryTag: null, validationTags: [] },
  ]);
});

test("a native filter is trusted for a one-tag query", () => {
  const [plan] = buildTagSearchPlans(["Action"], "AND");
  assert.equal(isNativeTagFilterAuthoritative(plan, 1, "AND"), true);
});

test("a partial native filter cannot bypass remaining AND tags", () => {
  const [plan] = buildTagSearchPlans(["Action", "Comedy"], "AND");
  assert.equal(isNativeTagFilterAuthoritative(plan, 1, "AND"), false);
});

test("OR trusts each separately filtered tag query", () => {
  const plans = buildTagSearchPlans(["Action", "Comedy"], "OR");
  assert.equal(isNativeTagFilterAuthoritative(plans[0], 1, "OR"), true);
  assert.equal(isNativeTagFilterAuthoritative(plans[1], 1, "OR"), true);
});

test("local tag matching keeps AND and OR semantics", () => {
  const manga = { genre: ["Action", "Fantasy"] };
  assert.equal(matchesTagMode(manga, ["Action", "Fantasy"], "AND"), true);
  assert.equal(matchesTagMode(manga, ["Action", "Comedy"], "AND"), false);
  assert.equal(matchesTagMode(manga, ["Action", "Comedy"], "OR"), true);
  assert.equal(matchesTagMode(manga, ["Romance", "Comedy"], "OR"), false);
});

test("missing status metadata is treated as UNKNOWN", () => {
  assert.equal(matchesStatus({ status: null }, ["UNKNOWN"]), true);
  assert.equal(matchesStatus({}, ["UNKNOWN"]), true);
  assert.equal(matchesStatus({ status: null }, ["COMPLETED"]), false);
  assert.equal(matchesStatus({ status: "COMPLETED" }, ["COMPLETED"]), true);
});

test("missing or UNKNOWN specific status asks for details before exclusion", () => {
  assert.equal(needsTagSearchDetails({}, [], "AND", false, ["COMPLETED"]), true);
  assert.equal(needsTagSearchDetails({ status: "UNKNOWN" }, [], "AND", false, ["COMPLETED"]), true);
  assert.equal(needsTagSearchDetails({ status: "ONGOING" }, [], "AND", false, ["COMPLETED"]), false);
  assert.equal(needsTagSearchDetails({}, [], "AND", false, ["UNKNOWN"]), false);
  assert.equal(needsTagSearchDetails({ status: "UNKNOWN" }, [], "AND", false, ["UNKNOWN"]), false);
});

test("missing genres ask for details only when tag verification is required", () => {
  assert.equal(needsTagSearchDetails({}, ["Action"], "AND", true, []), true);
  assert.equal(needsTagSearchDetails({ genre: ["Action"] }, ["Action"], "AND", true, []), false);
  assert.equal(needsTagSearchDetails({ genre: ["Romance"] }, ["Action"], "AND", true, []), false);
  assert.equal(needsTagSearchDetails({}, ["Action"], "AND", false, []), false);
});

test("a hydrated result must satisfy both status and tag constraints", () => {
  const manga = { genre: ["Action", "Fantasy"], status: "COMPLETED" };
  assert.equal(matchesTagSearchResult(manga, ["Action", "Fantasy"], "AND", true, ["COMPLETED"]), true);
  assert.equal(matchesTagSearchResult(manga, ["Action", "Comedy"], "AND", true, ["COMPLETED"]), false);
  assert.equal(matchesTagSearchResult(manga, ["Action"], "OR", true, ["ONGOING"]), false);
});


test("combined genre filters require every selected tag", () => {
  assert.equal(matchesAllTags({ genre: ["Action", "Fantasy"] }, ["Action", "Fantasy"]), true);
  assert.equal(matchesAllTags({ genre: ["action", "Fantasy"] }, ["Action", "FANTASY"]), true);
  assert.equal(matchesAllTags({ genre: ["Action"] }, ["Action", "Fantasy"]), false);
});

test("combined genre filters reject missing metadata but allow an empty filter", () => {
  assert.equal(matchesAllTags({}, ["Action"]), false);
  assert.equal(matchesAllTags({ genre: [] }, ["Action"]), false);
  assert.equal(matchesAllTags({}, []), true);
});


test("metadata enrichment tasks are selected fairly across sources", () => {
  const selected = takeFairSourceTasks([
    { sourceId: "A", tasks: ["a1", "a2", "a3"] },
    { sourceId: "B", tasks: ["b1", "b2"] },
    { sourceId: "C", tasks: ["c1"] },
  ], 5);

  assert.deepEqual(selected, [
    { sourceId: "A", task: "a1" },
    { sourceId: "B", task: "b1" },
    { sourceId: "C", task: "c1" },
    { sourceId: "A", task: "a2" },
    { sourceId: "B", task: "b2" },
  ]);
});

test("fair source selection preserves each queue and uses remaining budget", () => {
  const selected = takeFairSourceTasks([
    { sourceId: "A", tasks: [1, 2] },
    { sourceId: "B", tasks: [3] },
  ], 20);

  assert.deepEqual(selected, [
    { sourceId: "A", task: 1 },
    { sourceId: "B", task: 3 },
    { sourceId: "A", task: 2 },
  ]);
});

test("fair source selection safely handles an empty or invalid budget", () => {
  const queues = [{ sourceId: "A", tasks: [1, 2] }];
  assert.deepEqual(takeFairSourceTasks(queues, 0), []);
  assert.deepEqual(takeFairSourceTasks(queues, -5), []);
  assert.deepEqual(takeFairSourceTasks(queues, 1.8), [{ sourceId: "A", task: 1 }]);
});


test("progressive fair batches continue from each source without repeating items", () => {
  const queues = [
    { sourceId: "A", tasks: ["a1", "a2", "a3"] },
    { sourceId: "B", tasks: ["b1", "b2", "b3"] },
    { sourceId: "C", tasks: ["c1", "c2"] },
  ];
  const first = takeFairSourceTasks(queues, 4);
  const cursors = new Map<string, number>();
  for (const { sourceId } of first) cursors.set(sourceId, (cursors.get(sourceId) ?? 0) + 1);

  const second = takeFairSourceTasks(
    queues.map((queue) => ({
      sourceId: queue.sourceId,
      tasks: queue.tasks.slice(cursors.get(queue.sourceId) ?? 0),
    })),
    4,
  );

  assert.deepEqual(first.map((item) => item.task), ["a1", "b1", "c1", "a2"]);
  assert.deepEqual(second.map((item) => item.task), ["a3", "b2", "c2", "b3"]);
  const all = [...first, ...second].map((item) => item.task);
  assert.equal(new Set(all).size, all.length);
});


test("shuffleItems returns a shuffled copy without mutating the loaded results", () => {
  const loaded = [1, 2, 3, 4];
  let calls = 0;
  const shuffled = shuffleItems(loaded, () => {
    calls++;
    return 0;
  });

  assert.deepEqual(shuffled, [2, 3, 4, 1]);
  assert.deepEqual(loaded, [1, 2, 3, 4]);
  assert.notEqual(shuffled, loaded);
  assert.equal(calls, 3);
  assert.deepEqual([...shuffled].sort(), loaded);
});

test("shuffleItems handles empty and single-result lists", () => {
  assert.deepEqual(shuffleItems([]), []);
  assert.deepEqual(shuffleItems(["only"]), ["only"]);
});


test("shuffleItems safely clamps a random sample at the upper boundary", () => {
  const shuffled = shuffleItems([1, 2, 3], () => 1);
  assert.deepEqual(shuffled, [1, 2, 3]);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3]);
});


test("reconcileShuffledOrder preserves loaded order and shuffles only newly loaded IDs", () => {
  const order = reconcileShuffledOrder(
    ["b", "a", "removed"],
    ["a", "b", "c", "d", "c"],
    () => 0,
  );
  assert.deepEqual(order, ["b", "a", "d", "c"]);
  assert.equal(new Set(order).size, order.length);
});

test("reconcileShuffledOrder removes missing IDs and supports an empty update", () => {
  assert.deepEqual(
    reconcileShuffledOrder(["a", "b", "c"], ["b", "c"]),
    ["b", "c"],
  );
  assert.deepEqual(reconcileShuffledOrder(["a"], []), []);
});


test("keyword ranking prefers exact and normalized titles, then prefixes and contained phrases", () => {
  const results = [
    { id: "partial", title: "Boruto: Naruto Next Generations" },
    { id: "prefix", title: "Naruto Shippuden" },
    { id: "exact", title: "NARUTO" },
    { id: "article", title: "The Naruto" },
    { id: "unrelated", title: "One Piece" },
  ];

  assert.deepEqual(
    rankSearchResultsByTitle(results, "naruto").map((item) => item.id),
    ["exact", "article", "prefix", "partial", "unrelated"],
  );
});

test("keyword ranking uses conservative fuzzy matches and keeps extension duplicates", () => {
  const results = [
    { id: "fuzzy", title: "Narotu" },
    { id: "same-a", title: "Naruto", sourceId: "source-a" },
    { id: "same-b", title: "Naruto", sourceId: "source-b" },
    { id: "unrelated", title: "Bleach", sourceId: "source-c" },
  ];

  const ranked = rankSearchResultsByTitle(results, "Naruto");
  assert.deepEqual(ranked.map((item) => item.id), ["same-a", "same-b", "fuzzy", "unrelated"]);
  assert.equal(ranked.length, results.length);
});

test("keyword ranking preserves extension order when titles have no meaningful match", () => {
  const results = [
    { id: "first", title: "Bleach" },
    { id: "second", title: "One Piece" },
    { id: "third", title: "Dragon Ball" },
  ];

  assert.deepEqual(
    rankSearchResultsByTitle(results, "Naruto").map((item) => item.id),
    ["first", "second", "third"],
  );
});


test("keyword source sections put pinned sources first in the user's pin order", () => {
  const sources = [
    { id: "ja", lang: "ja", displayName: "Japanese" },
    { id: "en", lang: "en", displayName: "English" },
    { id: "pt-b", lang: "pt-BR", displayName: "Portuguese B" },
    { id: "pt-a", lang: "pt", displayName: "Portuguese A" },
  ];

  const ordered = orderKeywordSources(sources, ["pt-b", "ja"], ["en", "pt", "pt-br", "ja"]);
  assert.deepEqual(ordered.map((source) => source.id), ["pt-b", "ja", "en", "pt-a"]);
});

test("keyword source ordering preserves the configured language priority for unpinned sources", () => {
  const sources = [
    { id: "ja", lang: "ja", displayName: "Japanese" },
    { id: "en-b", lang: "en", displayName: "English B" },
    { id: "pt", lang: "pt-BR", displayName: "Portuguese" },
    { id: "en-a", lang: "en", displayName: "English A" },
  ];

  const ordered = orderKeywordSources(sources, [], ["en", "pt-br", "ja"]);
  assert.deepEqual(ordered.map((source) => source.id), ["en-a", "en-b", "pt", "ja"]);
});

test("keyword source ordering does not mutate inputs or resurrect missing pinned sources", () => {
  const sources = [
    { id: "pt", lang: "pt", displayName: "Portuguese" },
    { id: "en", lang: "en", displayName: "English" },
  ];
  const pins = ["missing", "pt"];
  const ordered = orderKeywordSources(sources, pins, ["en", "pt"]);

  assert.deepEqual(ordered.map((source) => source.id), ["pt", "en"]);
  assert.deepEqual(sources.map((source) => source.id), ["pt", "en"]);
  assert.deepEqual(pins, ["missing", "pt"]);
});


test("keyword ranking considers source and metadata aliases below the primary title", () => {
  const results = [
    { id: "alias-prefix", title: "Boruto: Two Blue Vortex", names: [{ name: "Naruto Next Generations", origin: "source", kind: null }] },
    { id: "title-prefix", title: "Naruto Shippuden" },
    { id: "alias-exact", title: "Sasuke Story", names: [{ name: "Naruto", origin: "metadata", kind: "synonym" }] },
    { id: "title-exact", title: "NARUTO" },
    { id: "unrelated", title: "One Piece" },
  ];

  assert.deepEqual(
    rankSearchResultsByTitle(results, "naruto").map((item) => item.id),
    ["title-exact", "alias-exact", "title-prefix", "alias-prefix", "unrelated"],
  );
});

test("runConcurrent supports a smaller worker budget for background tasks", async () => {
  let active = 0;
  let maximumActive = 0;
  await runConcurrent(
    Array.from({ length: 10 }, (_, index) => index),
    async () => {
      active++;
      maximumActive = Math.max(maximumActive, active);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      active--;
    },
    new AbortController().signal,
    2,
  );
  assert.equal(maximumActive, 2);
});


test("source chapter count lookup requires an exact source identity and synced inventory", () => {
  const sources = [
    { extensionId: "extension-a", externalId: "entry", chapterCount: 80, chaptersSyncedAt: "2026-12-18T10:00:00Z" },
    { extensionId: "extension-b", externalId: "entry", chapterCount: 15, chaptersSyncedAt: null },
  ];

  assert.deepEqual(findSyncedSourceChapterStats(sources, "extension-a", "entry"), {
    chapterCount: 80,
    chaptersSyncedAt: "2026-12-18T10:00:00Z",
  });
  assert.equal(findSyncedSourceChapterStats(sources, "extension-b", "entry"), null);
});
