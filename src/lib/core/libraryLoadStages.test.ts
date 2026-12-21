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
    () => auxiliary,
    (value) => { events.push(`primary:${value}`); },
    (value) => events.push(`auxiliary:${value}`),
  );

  await Promise.resolve();
  assert.deepEqual(events, ["primary:entries"]);

  resolveAuxiliary("folders");
  await loading;
  assert.deepEqual(events, ["primary:entries", "auxiliary:folders"]);
});

test("does not start auxiliary work before the primary request is published", async () => {
  let resolvePrimary!: (value: string) => void;
  let auxiliaryStarted = false;
  const events: string[] = [];
  const primary = new Promise<string>((resolve) => {
    resolvePrimary = resolve;
  });

  const loading = publishPrimaryBeforeAuxiliary(
    primary,
    async () => {
      auxiliaryStarted = true;
      events.push("auxiliary-started");
      return "folders";
    },
    (value) => { events.push(`primary:${value}`); },
    (value) => events.push(`auxiliary:${value}`),
  );

  await Promise.resolve();
  assert.equal(auxiliaryStarted, false);
  assert.deepEqual(events, []);

  resolvePrimary("entries");
  await loading;
  assert.equal(auxiliaryStarted, true);
  assert.deepEqual(events, ["primary:entries", "auxiliary-started", "auxiliary:folders"]);
});

test("does not start auxiliary work when the primary request fails", async () => {
  const error = new Error("primary failed");
  const events: string[] = [];

  await assert.rejects(
    publishPrimaryBeforeAuxiliary(
      Promise.reject(error),
      async () => {
        events.push("auxiliary-started");
        return "folders";
      },
      () => { events.push("primary"); },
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
      () => Promise.reject(error),
      () => { events.push("primary"); },
      () => events.push("auxiliary"),
    ),
    error,
  );
  assert.deepEqual(events, ["primary"]);
});
test("does not start auxiliary work when the primary result became stale", async () => {
  let auxiliaryStarted = false;
  const events: string[] = [];

  await publishPrimaryBeforeAuxiliary(
    Promise.resolve("old-server-entries"),
    async () => {
      auxiliaryStarted = true;
      events.push("auxiliary-started");
      return "old-server-folders";
    },
    () => {
      events.push("primary-discarded");
      return false;
    },
    () => events.push("auxiliary-published"),
  );

  assert.equal(auxiliaryStarted, false);
  assert.deepEqual(events, ["primary-discarded"]);
});
