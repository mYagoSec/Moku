export type BlobCacheInvalidationListener = (url: string) => void;

/** Small event bus used to keep derived URL caches in sync with blob revocation. */
export function createBlobCacheEventBus() {
  const listeners = new Set<BlobCacheInvalidationListener>();

  return {
    subscribe(listener: BlobCacheInvalidationListener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    emit(url: string): void {
      for (const listener of listeners) listener(url);
    },
  };
}
