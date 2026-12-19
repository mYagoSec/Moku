export const DEFAULT_CONCURRENCY = 4;

/** Run async work with a bounded worker pool and cooperative cancellation. */
export async function runConcurrent<T>(
  items: T[],
  fn: (item: T) => Promise<void>,
  signal: AbortSignal,
  concurrency = DEFAULT_CONCURRENCY,
): Promise<void> {
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      if (signal.aborted) return;
      await fn(items[index++]).catch(() => {});
    }
  }

  const requestedWorkers = Number.isFinite(concurrency)
    ? Math.floor(concurrency)
    : DEFAULT_CONCURRENCY;
  const workerCount = Math.min(Math.max(1, requestedWorkers), items.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
}
