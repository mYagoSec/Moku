import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequestTokenStore } from "./requestTokenStore.ts";

test("a stale request cannot complete or clear a newer request for the same key", () => {
  const requests = createRequestTokenStore<string>();
  const oldRequest = requests.start("/chapter/page-1");

  requests.invalidate("/chapter/page-1");
  const freshRequest = requests.start("/chapter/page-1");

  assert.equal(requests.isCurrent("/chapter/page-1", oldRequest), false);
  assert.equal(requests.isCurrent("/chapter/page-1", freshRequest), true);
  assert.equal(requests.complete("/chapter/page-1", oldRequest), false);
  assert.equal(requests.isCurrent("/chapter/page-1", freshRequest), true);
  assert.equal(requests.complete("/chapter/page-1", freshRequest), true);
  assert.equal(requests.isCurrent("/chapter/page-1", freshRequest), false);
});

test("invalidating one key does not cancel requests for other pages", () => {
  const requests = createRequestTokenStore<string>();
  const first = requests.start("/chapter-a/page-1");
  const second = requests.start("/chapter-b/page-1");

  requests.invalidate("/chapter-a/page-1");

  assert.equal(requests.isCurrent("/chapter-a/page-1", first), false);
  assert.equal(requests.isCurrent("/chapter-b/page-1", second), true);
});

test("global invalidation makes every active request stale", () => {
  const requests = createRequestTokenStore<string>();
  const first = requests.start("/chapter-a/page-1");
  const second = requests.start("/chapter-b/page-1");

  requests.invalidateAll();

  assert.equal(requests.isCurrent("/chapter-a/page-1", first), false);
  assert.equal(requests.isCurrent("/chapter-b/page-1", second), false);
});

test("a stale async result cannot publish after a newer request replaces it", async () => {
  const requests = createRequestTokenStore<string>();
  const cache = new Map<string, string>();
  const key = "chapter-1";
  const staleToken = requests.start(key);

  let finishStale!: (value: string) => void;
  const staleRequest = new Promise<string>(resolve => { finishStale = resolve; })
    .then(value => {
      if (!requests.isCurrent(key, staleToken)) return;
      cache.set(key, value);
      requests.complete(key, staleToken);
    });

  requests.invalidate(key);
  const currentToken = requests.start(key);
  const currentRequest = Promise.resolve("fresh-pages").then(value => {
    if (!requests.isCurrent(key, currentToken)) return;
    cache.set(key, value);
    requests.complete(key, currentToken);
  });

  await currentRequest;
  finishStale("stale-pages");
  await staleRequest;

  assert.equal(cache.get(key), "fresh-pages");
  assert.equal(requests.complete(key, staleToken), false);
});
