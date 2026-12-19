import { test } from "node:test";
import assert from "node:assert/strict";
import { publishPrimaryBeforeAuxiliary } from "#lib/core/libraryLoadStages.ts";

test("publishes primary library entries before slower auxiliary data", async () => {
  let resolveAuxiliary!: (value: string) => void;
  const auxiliary = new Promise<string>((resolve) => {
    resolveAuxiliary = resolve;
  });
  const events: string[] = [];

  const loading = publishPrimaryBeforeAuxiliary(
    Promise.resolve("entries"),
    auxiliary,
    (value) => events.push(`primary:${value}`),
    (value) => events.push(`auxiliary:${value}`),
  );

  await Promise.resolve();
  assert.deepEqual(events, ["primary:entries"]);

  resolveAuxiliary("folders");
  await loading;
  assert.deepEqual(events, ["primary:entries", "auxiliary:folders"]);
});

test("does not publish data when the primary request fails", async () => {
  const error = new Error("primary failed");
  const events: string[] = [];

  await assert.rejects(
    publishPrimaryBeforeAuxiliary(
      Promise.reject(error),
      Promise.resolve("folders"),
      () => events.push("primary"),
      () => events.push("auxiliary"),
    ),
    error,
  );
  assert.deepEqual(events, []);
});

test("publishes primary data before surfacing an auxiliary failure", async () => {
  const error = new Error("auxiliary failed");
  const events: string[] = [];

  await assert.rejects(
    publishPrimaryBeforeAuxiliary(
      Promise.resolve("entries"),
      Promise.reject(error),
      () => events.push("primary"),
      () => events.push("auxiliary"),
    ),
    error,
  );
  assert.deepEqual(events, ["primary"]);
});
