export interface ActivityGate {
  begin(): void;
  end(): boolean;
  isActive(): boolean;
  waitForIdle(signal: AbortSignal): Promise<void>;
}

/**
 * Lets interactive work temporarily pause speculative background tasks without
 * cancelling their queues or losing completed cache entries.
 */
export function createActivityGate(): ActivityGate {
  let activeCount = 0;
  const waiters = new Set<() => void>();

  const notifyIdle = () => {
    if (activeCount !== 0) return;
    for (const resume of [...waiters]) resume();
  };

  return {
    begin() {
      activeCount++;
    },
    end() {
      activeCount = Math.max(0, activeCount - 1);
      notifyIdle();
      return activeCount === 0;
    },
    isActive() {
      return activeCount > 0;
    },
    waitForIdle(signal) {
      if (activeCount === 0 || signal.aborted) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const resume = () => {
          waiters.delete(resume);
          signal.removeEventListener("abort", resume);
          resolve();
        };
        waiters.add(resume);
        signal.addEventListener("abort", resume, { once: true });
        if (activeCount === 0 || signal.aborted) resume();
      });
    },
  };
}
