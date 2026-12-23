import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyInstalledExtensionChange,
  createInstalledExtensionsCache,
} from "#lib/core/installedExtensionsCache.ts";

interface TestExtension {
  id: string;
  packageName: string;
  version: string;
  installed: boolean;
}

const ext = (
  packageName: string,
  version = "1.0",
  installed = true,
  id = packageName,
): TestExtension => ({ id, packageName, version, installed });

test("concurrent readers share one request and reuse the fresh snapshot", async () => {
  let calls = 0;
  const cache = createInstalledExtensionsCache(async () => {
    calls++;
    return [ext("alpha")];
  });

  const [first, second] = await Promise.all([cache.load(), cache.load()]);
  assert.equal(calls, 1);
  assert.deepEqual(first, [ext("alpha")]);
  assert.deepEqual(second, [ext("alpha")]);
  assert.deepEqual(await cache.load(), [ext("alpha")]);
  assert.equal(calls, 1);
});

test("expired snapshots and forced refreshes fetch the catalog again", async () => {
  let now = 1_000;
  let calls = 0;
  const cache = createInstalledExtensionsCache(async () => {
    calls++;
    return [ext("alpha", `${calls}.0`)];
  }, 100, () => now);

  assert.equal((await cache.load())[0].version, "1.0");
  now += 99;
  assert.equal((await cache.load())[0].version, "1.0");
  now += 2;
  assert.equal((await cache.load())[0].version, "2.0");
  assert.equal((await cache.load(true))[0].version, "3.0");
  assert.equal(calls, 3);
});

test("confirmed mutations replace or remove one local extension row", () => {
  const before = [ext("alpha"), ext("beta")];
  const updated = applyInstalledExtensionChange(before, ext("alpha", "2.0"), "update");
  assert.deepEqual(updated, [ext("alpha", "2.0"), ext("beta")]);
  assert.deepEqual(before, [ext("alpha"), ext("beta")]);

  const installed = applyInstalledExtensionChange(updated, ext("gamma"), "install");
  assert.deepEqual(installed, [ext("alpha", "2.0"), ext("beta"), ext("gamma")]);

  const removed = applyInstalledExtensionChange(installed, ext("beta", "1.0", false), "uninstall");
  assert.deepEqual(removed, [ext("alpha", "2.0"), ext("gamma")]);
});

test("same package from different repositories remains isolated by local row ID", () => {
  const before = [
    ext("org.example.shared", "1.0", true, "repo-a-row"),
    ext("org.example.shared", "1.0", true, "repo-b-row"),
    ext("org.example.other", "1.0", true, "other-row"),
  ];

  const updated = applyInstalledExtensionChange(
    before,
    ext("org.example.shared", "2.0", true, "repo-a-row"),
    "update",
  );
  assert.deepEqual(updated, [
    ext("org.example.shared", "2.0", true, "repo-a-row"),
    ext("org.example.shared", "1.0", true, "repo-b-row"),
    ext("org.example.other", "1.0", true, "other-row"),
  ]);

  const removed = applyInstalledExtensionChange(
    updated,
    ext("org.example.shared", "2.0", false, "repo-a-row"),
    "uninstall",
  );
  assert.deepEqual(removed, [
    ext("org.example.shared", "1.0", true, "repo-b-row"),
    ext("org.example.other", "1.0", true, "other-row"),
  ]);
});

test("a mutation replaces the variants of only its local extension row", () => {
  const before = [
    ext("org.example.shared", "1.0", true, "42@101"),
    ext("org.example.shared", "1.0", true, "42@202"),
    ext("org.example.shared", "1.0", true, "91@101"),
    ext("org.example.other", "1.0", true, "12"),
  ];

  const updated = applyInstalledExtensionChange(
    before,
    ext("org.example.shared", "2.0", true, "42"),
    "update",
  );
  assert.deepEqual(updated, [
    ext("org.example.shared", "2.0", true, "42"),
    ext("org.example.shared", "1.0", true, "91@101"),
    ext("org.example.other", "1.0", true, "12"),
  ]);

  const removed = applyInstalledExtensionChange(
    updated,
    ext("org.example.shared", "2.0", false, "42"),
    "uninstall",
  );
  assert.deepEqual(removed, [
    ext("org.example.shared", "1.0", true, "91@101"),
    ext("org.example.other", "1.0", true, "12"),
  ]);
});

test("server-confirmed mutations update a fresh cache without another global request", async () => {
  let calls = 0;
  const cache = createInstalledExtensionsCache(async () => {
    calls++;
    return [ext("alpha"), ext("beta")];
  });

  await cache.load();
  assert.deepEqual(cache.applyMutation(ext("alpha", "2.0"), "update"), [
    ext("alpha", "2.0"), ext("beta"),
  ]);
  assert.deepEqual(cache.applyMutation(ext("gamma"), "install"), [
    ext("alpha", "2.0"), ext("beta"), ext("gamma"),
  ]);
  assert.deepEqual(cache.applyMutation(ext("beta", "1.0", false), "uninstall"), [
    ext("alpha", "2.0"), ext("gamma"),
  ]);
  assert.deepEqual(await cache.load(), [ext("alpha", "2.0"), ext("gamma")]);
  assert.equal(calls, 1);
});

test("does not renew an expired catalog from a single-item mutation", async () => {
  let now = 1_000;
  let calls = 0;
  const cache = createInstalledExtensionsCache(async () => {
    calls++;
    return calls === 1
      ? [ext("alpha")]
      : [ext("alpha"), ext("beta")];
  }, 100, () => now);

  await cache.load();
  now += 101;
  assert.equal(cache.applyMutation(ext("gamma"), "install"), null);
  assert.equal(cache.isFresh(), false);
  assert.deepEqual(await cache.load(), [ext("alpha"), ext("beta")]);
  assert.equal(calls, 2);
});

test("an obsolete in-flight response cannot replace a newer snapshot", async () => {
  const resolvers: Array<(items: TestExtension[]) => void> = [];
  let calls = 0;
  const cache = createInstalledExtensionsCache(() => {
    calls++;
    return new Promise<TestExtension[]>((resolve) => resolvers.push(resolve));
  });

  const oldRequest = cache.load();
  cache.invalidate();
  const freshRequest = cache.load();
  assert.equal(calls, 2);

  resolvers[0]([ext("stale")]);
  await Promise.resolve();
  await Promise.resolve();
  resolvers[1]([ext("fresh")]);

  const [oldResult, freshResult] = await Promise.all([oldRequest, freshRequest]);
  assert.deepEqual(oldResult, [ext("fresh")]);
  assert.deepEqual(freshResult, [ext("fresh")]);
  assert.deepEqual(cache.peek(), [ext("fresh")]);
});
