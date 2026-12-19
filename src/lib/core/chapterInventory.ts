import type { MangaInfo } from "#lib/server-adapters/types.ts";
import {
  analyzeMissingChapterNumbers,
  type ChapterGapRange,
} from "#lib/core/chapterGaps.ts";

export interface ChapterInventory {
  details: MangaInfo;
  missingChapterCount: number | null;
  missingChapterRanges: ChapterGapRange[];
}

export type ChapterInventoryPriority = "background" | "interactive";

export interface ChapterInventoryLoadOptions {
  /** Cancel a queued request when its last consumer is no longer interested. */
  signal?: AbortSignal;
  /** User-driven work can move ahead of speculative card enrichment. */
  priority?: ChapterInventoryPriority;
}

type InventoryTask = {
  key: string;
  promise: Promise<ChapterInventory>;
  fetch: () => Promise<MangaInfo>;
  resolve: (value: ChapterInventory) => void;
  reject: (reason: unknown) => void;
  priority: number;
  state: "queued" | "active" | "settled" | "cancelled";
  consumers: number;
};

type CachedInventory = {
  promise: Promise<ChapterInventory>;
  expiresAt: number;
  task?: InventoryTask;
};

const MAX_CONCURRENT_INVENTORIES = 3;
const MAX_CONCURRENT_BACKGROUND_INVENTORIES = 1;
const MAX_CACHE_ENTRIES = 160;
const CACHE_TTL_MS = 15 * 60 * 1000;

const inventoryCache = new Map<string, CachedInventory>();
const inventoryQueue: InventoryTask[] = [];
let activeInventories = 0;
let activeBackgroundInventories = 0;

function inventoryKey(extensionId: string, sourceEntryId: string): string {
  return `${extensionId}\u0000${sourceEntryId}`;
}

function createAbortError(): Error {
  const error = new Error("Chapter inventory request was cancelled.");
  error.name = "AbortError";
  return error;
}

/** Shared analysis used by search cards, migration review and the series detail. */
export function analyzeChapterInventory(
  chapters: readonly { number: number | null | undefined; scanlator?: string | null }[],
) {
  return analyzeMissingChapterNumbers(chapters);
}

function trimInventoryCache(): void {
  const now = Date.now();

  for (const [key, cached] of inventoryCache) {
    if (cached.expiresAt > 0 && cached.expiresAt <= now) inventoryCache.delete(key);
  }

  while (inventoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestResolved = [...inventoryCache.entries()].find(([, cached]) => cached.expiresAt > 0);
    if (!oldestResolved) break;
    inventoryCache.delete(oldestResolved[0]);
  }
}

function insertQueuedTask(task: InventoryTask): void {
  const insertAt = inventoryQueue.findIndex((queued) => queued.priority < task.priority);
  if (insertAt === -1) inventoryQueue.push(task);
  else inventoryQueue.splice(insertAt, 0, task);
}

function promoteQueuedTask(task: InventoryTask, priority: number): void {
  if (task.state !== "queued" || priority <= task.priority) return;
  const currentIndex = inventoryQueue.indexOf(task);
  if (currentIndex !== -1) inventoryQueue.splice(currentIndex, 1);
  task.priority = priority;
  insertQueuedTask(task);
}

function cancelUnusedQueuedTask(task: InventoryTask): void {
  if (task.state !== "queued" || task.consumers > 0) return;

  const queueIndex = inventoryQueue.indexOf(task);
  if (queueIndex !== -1) inventoryQueue.splice(queueIndex, 1);
  task.state = "cancelled";

  if (inventoryCache.get(task.key)?.promise === task.promise) {
    inventoryCache.delete(task.key);
  }

  task.reject(createAbortError());
}

function subscribeToTask(
  task: InventoryTask,
  signal?: AbortSignal,
): Promise<ChapterInventory> {
  if (signal?.aborted) return Promise.reject(createAbortError());

  task.consumers++;

  if (!signal) {
    return task.promise.then(
      (inventory) => {
        task.consumers--;
        return inventory;
      },
      (error: unknown) => {
        task.consumers--;
        throw error;
      },
    );
  }

  return new Promise<ChapterInventory>((resolve, reject) => {
    let settled = false;

    const release = (): boolean => {
      if (settled) return false;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      task.consumers--;
      return true;
    };

    const onAbort = (): void => {
      if (!release()) return;
      reject(createAbortError());
      cancelUnusedQueuedTask(task);
    };

    signal.addEventListener("abort", onAbort, { once: true });

    // Close the small race between the initial check and listener registration.
    if (signal.aborted) {
      onAbort();
      return;
    }

    task.promise.then(
      (inventory) => {
        if (release()) resolve(inventory);
      },
      (error: unknown) => {
        if (release()) reject(error);
      },
    );
  });
}

function drainInventoryQueue(): void {
  while (activeInventories < MAX_CONCURRENT_INVENTORIES && inventoryQueue.length > 0) {
    // Speculative card enrichment must not occupy the same budget as user-driven
    // migration/detail work. Interactive tasks can still use the full pool.
    const nextIndex = inventoryQueue.findIndex((task) =>
      task.state === "queued" &&
      (task.priority > 0 || activeBackgroundInventories < MAX_CONCURRENT_BACKGROUND_INVENTORIES)
    );
    if (nextIndex < 0) return;

    const [task] = inventoryQueue.splice(nextIndex, 1);
    if (task.state !== "queued") continue;

    const isBackground = task.priority === 0;
    task.state = "active";
    activeInventories++;
    if (isBackground) activeBackgroundInventories++;

    void Promise.resolve()
      .then(() => task.fetch())
      .then((details) => {
        const analysis = analyzeChapterInventory(details.chapters ?? []);
        const inventory: ChapterInventory = {
          details,
          missingChapterCount: analysis.missingChapterCount,
          missingChapterRanges: analysis.ranges,
        };
        const cached = inventoryCache.get(task.key);
        if (cached?.promise === task.promise) {
          inventoryCache.set(task.key, {
            promise: Promise.resolve(inventory),
            expiresAt: Date.now() + CACHE_TTL_MS,
          });
        }
        task.state = "settled";
        task.resolve(inventory);
      })
      .catch((error: unknown) => {
        if (inventoryCache.get(task.key)?.promise === task.promise) inventoryCache.delete(task.key);
        task.state = "settled";
        task.reject(error);
      })
      .finally(() => {
        activeInventories--;
        if (isBackground) activeBackgroundInventories--;
        drainInventoryQueue();
      });
  }
}

/**
 * Shares full source chapter inventories between search cards and the migration
 * confirmation flow. User-driven requests take priority over card enrichment.
 * Background requests can be removed from the queue when their last consumer
 * leaves the viewport; successful inventories are cached briefly.
 */
export function loadChapterInventory(
  extensionId: string,
  sourceEntryId: string,
  fetch: () => Promise<MangaInfo>,
  options: ChapterInventoryLoadOptions = {},
): Promise<ChapterInventory> {
  const { signal, priority = "interactive" } = options;
  if (signal?.aborted) return Promise.reject(createAbortError());

  const key = inventoryKey(extensionId, sourceEntryId);
  const priorityValue = priority === "interactive" ? 1 : 0;
  const existing = inventoryCache.get(key);

  if (existing && (existing.expiresAt === 0 || existing.expiresAt > Date.now())) {
    if (existing.task) {
      promoteQueuedTask(existing.task, priorityValue);
      return subscribeToTask(existing.task, signal);
    }
    return existing.promise;
  }
  if (existing) inventoryCache.delete(key);

  trimInventoryCache();

  let resolve!: (value: ChapterInventory) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<ChapterInventory>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  const task: InventoryTask = {
    key,
    promise,
    fetch,
    resolve,
    reject,
    priority: priorityValue,
    state: "queued",
    consumers: 0,
  };

  inventoryCache.set(key, { promise, expiresAt: 0, task });
  insertQueuedTask(task);
  const consumerPromise = subscribeToTask(task, signal);
  drainInventoryQueue();
  return consumerPromise;
}
