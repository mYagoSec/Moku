import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCachedFilterOptions } from "#lib/components/browse/lib/filterOptionsCache.ts";

test("shares an in-flight filter-options request for the same source", async () => {
  let resolve!: (value: string[]) => void;
  const pending = new Promise<string[]>((res) => {
    resolve = res;
  });
  let calls = 0;

  const first = loadCachedFilterOptions("filter-cache-shared", () => {
    calls++;
    return pending;
  });
  const second = loadCachedFilterOptions("filter-cache-shared", () => {
    calls++;
    return Promise.resolve(["unexpected"]);
  });

  assert.equal(calls, 0);
  resolve(["Genre", "Status"]);
  const [a, b] = await Promise.all([first, second]);

  assert.equal(calls, 1);
  assert.deepEqual(a, ["Genre", "Status"]);
  assert.deepEqual(b, ["Genre", "Status"]);
});

test("reuses successful filter options after the first request resolves", async () => {
  let calls = 0;
  const first = await loadCachedFilterOptions("filter-cache-success", async () => {
    calls++;
    return ["Action"];
  });
  const second = await loadCachedFilterOptions("filter-cache-success", async () => {
    calls++;
    return ["Other"];
  });

  assert.deepEqual(first, ["Action"]);
  assert.deepEqual(second, ["Action"]);
  assert.equal(calls, 1);
});

test("does not cache failures and allows the source filters to be retried", async () => {
  let calls = 0;
  await assert.rejects(
    loadCachedFilterOptions("filter-cache-failure", async () => {
      calls++;
      throw new Error("filter options unavailable");
    }),
    /filter options unavailable/,
  );

  const retried = await loadCachedFilterOptions("filter-cache-failure", async () => {
    calls++;
    return ["Action"];
  });

  assert.equal(calls, 2);
  assert.deepEqual(retried, ["Action"]);
});
