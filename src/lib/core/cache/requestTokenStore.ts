export interface RequestTokenStore<K> {
  start(key: K): symbol;
  isCurrent(key: K, token: symbol): boolean;
  complete(key: K, token: symbol): boolean;
  invalidate(key: K): void;
  invalidateAll(): void;
}

/**
 * Tracks the newest asynchronous request per cache key.
 * A stale request can finish, but it cannot publish its result or clear a newer request.
 */
export function createRequestTokenStore<K>(): RequestTokenStore<K> {
  const current = new Map<K, symbol>();

  return {
    start(key): symbol {
      const token = Symbol();
      current.set(key, token);
      return token;
    },

    isCurrent(key, token): boolean {
      return current.get(key) === token;
    },

    complete(key, token): boolean {
      if (current.get(key) !== token) return false;
      current.delete(key);
      return true;
    },

    invalidate(key): void {
      current.delete(key);
    },

    invalidateAll(): void {
      current.clear();
    },
  };
}
