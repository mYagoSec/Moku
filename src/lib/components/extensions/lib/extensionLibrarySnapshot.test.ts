import { test } from "node:test";
import assert from "node:assert/strict";
import { createExtensionLibrarySnapshotCache } from "#lib/components/extensions/lib/extensionLibrarySnapshot.ts";

test("concurrent readers share the same in-flight extension-library request", async () => {
  let calls = 0;
  const cache = createExtensionLibrarySnapshotCache<string[]>(5_000);
  const fetcher = async () => { calls += 1; return ["one", "two"]; };
  const [first, second] = await Promise.all([cache.load("server-a", fetcher), cache.load("server-a", fetcher)]);
  assert.equal(calls, 1);
  assert.deepEqual(first, ["one", "two"]);
  assert.deepEqual(second, ["one", "two"]);
  assert.deepEqual(await cache.load("server-a", fetcher), ["one", "two"]);
  assert.equal(calls, 1);
});

test("snapshots expire after TTL and server keys are isolated", async () => {
  let now = 1_000;
  let calls = 0;
  const cache = createExtensionLibrarySnapshotCache<string[]>(100, () => now);
  const fetcher = async () => [`snapshot-${++calls}`];
  assert.deepEqual(await cache.load("server-a", fetcher), ["snapshot-1"]);
  now += 99;
  assert.deepEqual(await cache.load("server-a", fetcher), ["snapshot-1"]);
  assert.deepEqual(await cache.load("server-b", fetcher), ["snapshot-2"]);
  now += 2;
  assert.deepEqual(await cache.load("server-a", fetcher), ["snapshot-3"]);
  assert.equal(calls, 3);
});

test("failed requests are evicted so a later reader can retry", async () => {
  let calls = 0;
  const cache = createExtensionLibrarySnapshotCache<string[]>();
  await assert.rejects(cache.load("server", async () => { calls += 1; throw new Error("temporary failure"); }), /temporary failure/);
  assert.deepEqual(await cache.load("server", async () => { calls += 1; return ["recovered"]; }), ["recovered"]);
  assert.equal(calls, 2);
});

test("invalidated in-flight requests cannot replace a newer snapshot", async () => {
  const resolvers: Array<(value: string[]) => void> = [];
  let calls = 0;
  const cache = createExtensionLibrarySnapshotCache<string[]>();
  const fetcher = () => { calls += 1; return new Promise<string[]>((resolve) => resolvers.push(resolve)); };
  const staleRequest = cache.load("server", fetcher);
  await Promise.resolve();
  cache.invalidate("server");
  const currentRequest = cache.load("server", fetcher);
  await Promise.resolve();
  assert.equal(calls, 2);
  resolvers[0](["stale"]);
  assert.deepEqual(await staleRequest, ["stale"]);
  resolvers[1](["current"]);
  assert.deepEqual(await currentRequest, ["current"]);
  assert.deepEqual(await cache.load("server", async () => { calls += 1; return ["refetch"]; }), ["current"]);
  assert.equal(calls, 2);
});