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

type InventoryTask = {
  key: string;
  promise: Promise<ChapterInventory>;
  fetch: () => Promise<MangaInfo>;
  resolve: (value: ChapterInventory) => void;
  reject: (reason: unknown) => void;
};

type CachedInventory = {
  promise: Promise<ChapterInventory>;
  expiresAt: number;
};

const MAX_CONCURRENT_INVENTORIES = 3;
const MAX_CACHE_ENTRIES = 160;
const CACHE_TTL_MS = 15 * 60 * 1000;

const inventoryCache = new Map<string, CachedInventory>();
const inventoryQueue: InventoryTask[] = [];
let activeInventories = 0;

function inventoryKey(extensionId: string, sourceEntryId: string): string {
  return `${extensionId}\u0000${sourceEntryId}`;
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

function drainInventoryQueue(): void {
  while (activeInventories < MAX_CONCURRENT_INVENTORIES && inventoryQueue.length > 0) {
    const task = inventoryQueue.shift()!;
    activeInventories++;

    void task.fetch()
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
        task.resolve(inventory);
      })
      .catch((error: unknown) => {
        if (inventoryCache.get(task.key)?.promise === task.promise) inventoryCache.delete(task.key);
        task.reject(error);
      })
      .finally(() => {
        activeInventories--;
        drainInventoryQueue();
      });
  }
}

/**
 * Shares full source chapter inventories between search cards and the migration
 * confirmation flow. Requests are bounded globally and successful inventories
 * are cached briefly; failures are not cached so a later attempt can retry.
 */
export function loadChapterInventory(
  extensionId: string,
  sourceEntryId: string,
  fetch: () => Promise<MangaInfo>,
): Promise<ChapterInventory> {
  const key = inventoryKey(extensionId, sourceEntryId);
  const existing = inventoryCache.get(key);
  if (existing && (existing.expiresAt === 0 || existing.expiresAt > Date.now())) {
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

  inventoryCache.set(key, { promise, expiresAt: 0 });
  inventoryQueue.push({ key, promise, fetch, resolve, reject });
  drainInventoryQueue();
  return promise;
}
