import { test } from "node:test";
import assert from "node:assert/strict";
import { createActivityGate } from "#lib/components/browse/lib/activityGate.ts";

test("background work waits until all interactive operations finish", async () => {
  const gate = createActivityGate();
  gate.begin();
  gate.begin();

  let resumed = false;
  const waiting = gate.waitForIdle(new AbortController().signal).then(() => {
    resumed = true;
  });

  assert.equal(gate.isActive(), true);
  gate.end();
  await Promise.resolve();
  assert.equal(resumed, false);

  assert.equal(gate.end(), true);
  await waiting;
  assert.equal(resumed, true);
  assert.equal(gate.isActive(), false);
});

test("background wait is released when its signal is aborted", async () => {
  const gate = createActivityGate();
  gate.begin();
  const controller = new AbortController();
  let resumed = false;

  const waiting = gate.waitForIdle(controller.signal).then(() => {
    resumed = true;
  });
  controller.abort();
  await waiting;

  assert.equal(resumed, true);
  assert.equal(gate.isActive(), true);
  gate.end();
});

test("wait resolves immediately while no interactive work is active", async () => {
  const gate = createActivityGate();
  let resumed = false;

  await gate.waitForIdle(new AbortController().signal).then(() => {
    resumed = true;
  });

  assert.equal(resumed, true);
  assert.equal(gate.isActive(), false);
});
