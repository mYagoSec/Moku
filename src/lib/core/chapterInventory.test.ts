import { test } from "node:test";
import assert from "node:assert/strict";
import type { MangaInfo } from "#lib/server-adapters/types.ts";
import { loadChapterInventory } from "#lib/core/chapterInventory.ts";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function details(id: string): MangaInfo {
  return { id, chapters: [] } as unknown as MangaInfo;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

test("cancelling the last queued card consumer removes its pending inventory", async () => {
  const blockers = ["blocker-a", "blocker-b", "blocker-c"].map(() => deferred<MangaInfo>());
  const blockerRequests = blockers.map((blocker, index) =>
    loadChapterInventory("queue-test", `blocker-${index}`, () => blocker.promise),
  );

  const controller = new AbortController();
  let cancelledFetches = 0;
  const cancelledRequest = loadChapterInventory(
    "queue-test",
    "cancelled-card",
    async () => {
      cancelledFetches++;
      return details("cancelled-card");
    },
    { signal: controller.signal, priority: "background" },
  );

  controller.abort();
  await assert.rejects(cancelledRequest, isAbortError);

  blockers.forEach((blocker, index) => blocker.resolve(details(`blocker-${index}`)));
  await Promise.all(blockerRequests);

  const retried = await loadChapterInventory(
    "queue-test",
    "cancelled-card",
    async () => {
      cancelledFetches++;
      return details("cancelled-card");
    },
    { priority: "interactive" },
  );

  assert.equal(cancelledFetches, 1);
  assert.equal(retried.details.id, "cancelled-card");
});

test("speculative background inventory is limited to one concurrent request", async () => {
  const blockers = Array.from({ length: 4 }, () => deferred<MangaInfo>());
  let active = 0;
  let maximum = 0;
  const requests = blockers.map((blocker, index) =>
    loadChapterInventory(
      "background-budget-test",
      `entry-${index}`,
      async () => {
        active++;
        maximum = Math.max(maximum, active);
        try {
          await blocker.promise;
          return details(`entry-${index}`);
        } finally {
          active--;
        }
      },
      { priority: "background" },
    ),
  );

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(maximum, 1);

  blockers.forEach((blocker) => blocker.resolve(details("released")));
  await Promise.all(requests);
  assert.equal(maximum, 1);
});

test("interactive inventory jumps ahead of queued background card enrichment", async () => {
  const blockers = ["priority-a", "priority-b", "priority-c"].map(() => deferred<MangaInfo>());
  const blockerRequests = blockers.map((blocker, index) =>
    loadChapterInventory("priority-test", `blocker-${index}`, () => blocker.promise),
  );

  const controller = new AbortController();
  let backgroundFetches = 0;
  const backgroundRequest = loadChapterInventory(
    "priority-test",
    "background-card",
    async () => {
      backgroundFetches++;
      return details("background-card");
    },
    { signal: controller.signal, priority: "background" },
  );

  let notifyInteractiveStarted!: () => void;
  const interactiveStarted = new Promise<void>((resolve) => {
    notifyInteractiveStarted = resolve;
  });
  const interactiveRequest = loadChapterInventory(
    "priority-test",
    "interactive-selection",
    async () => {
      notifyInteractiveStarted();
      return details("interactive-selection");
    },
    { priority: "interactive" },
  );

  blockers[0].resolve(details("priority-a"));
  await interactiveStarted;

  controller.abort();
  await assert.rejects(backgroundRequest, isAbortError);

  blockers[1].resolve(details("priority-b"));
  blockers[2].resolve(details("priority-c"));
  const [interactive] = await Promise.all([interactiveRequest, ...blockerRequests]);

  assert.equal(interactive.details.id, "interactive-selection");
  assert.equal(backgroundFetches, 0);
});


test("interactive interest promotes the same queued visible-card inventory", async () => {
  const blockers = ["shared-a", "shared-b", "shared-c"].map(() => deferred<MangaInfo>());
  const blockerRequests = blockers.map((blocker, index) =>
    loadChapterInventory("shared-priority-test", `blocker-${index}`, () => blocker.promise),
  );

  const controller = new AbortController();
  let fetches = 0;
  let notifyStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    notifyStarted = resolve;
  });
  const backgroundRequest = loadChapterInventory(
    "shared-priority-test",
    "visible-card",
    async () => {
      fetches++;
      notifyStarted();
      return details("visible-card");
    },
    { signal: controller.signal, priority: "background" },
  );

  const interactiveRequest = loadChapterInventory(
    "shared-priority-test",
    "visible-card",
    async () => {
      throw new Error("A shared inventory must reuse the queued background fetch.");
    },
    { priority: "interactive" },
  );

  blockers[0].resolve(details("shared-a"));
  await started;
  blockers[1].resolve(details("shared-b"));
  blockers[2].resolve(details("shared-c"));

  const [background, interactive] = await Promise.all([
    backgroundRequest,
    interactiveRequest,
    ...blockerRequests,
  ]);

  assert.equal(fetches, 1);
  assert.strictEqual(background, interactive);
});
