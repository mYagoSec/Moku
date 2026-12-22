import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getStripLoadWindow,
  stripPageLoadPriority,
  STRIP_LOAD_AHEAD,
  STRIP_LOAD_BEHIND,
} from "#lib/components/media/manga/lib/stripLoadWindow.ts";

test("the Long Strip window loads a bounded buffer biased toward upcoming pages", () => {
  const range = getStripLoadWindow(100, 500);
  assert.equal(range.loadStart, 96);
  assert.equal(range.loadEnd, 108);
  assert.equal(range.loadEnd - range.loadStart + 1, 13);
  assert.equal(range.unloadStart, 90);
  assert.equal(range.unloadEnd, 112);
});

test("the first and last pages clamp the load and retention windows", () => {
  assert.deepEqual(getStripLoadWindow(0, 20), {
    loadStart: 0, loadEnd: 8, unloadStart: 0, unloadEnd: 12,
  });
  assert.deepEqual(getStripLoadWindow(19, 20), {
    loadStart: 15, loadEnd: 19, unloadStart: 9, unloadEnd: 19,
  });
});

test("empty and invalid inventories return an empty window", () => {
  assert.deepEqual(getStripLoadWindow(0, 0), {
    loadStart: 0, loadEnd: -1, unloadStart: 0, unloadEnd: -1,
  });
  assert.deepEqual(getStripLoadWindow(0, -1), {
    loadStart: 0, loadEnd: -1, unloadStart: 0, unloadEnd: -1,
  });
});

test("an invalid center safely anchors the window at the first page", () => {
  assert.deepEqual(getStripLoadWindow(Number.NaN, 20), {
    loadStart: 0, loadEnd: 8, unloadStart: 0, unloadEnd: 12,
  });
});

test("the current page and upcoming pages receive higher fetch priority", () => {
  assert.equal(stripPageLoadPriority(100, 100), 16);
  assert.equal(stripPageLoadPriority(101, 100), 15);
  assert.equal(stripPageLoadPriority(108, 100), 8);
  assert.equal(stripPageLoadPriority(99, 100), 3);
  assert.equal(stripPageLoadPriority(96, 100), 0);
});

test("priority is based on the read line, not on whether a page is in the first chapter", () => {
  assert.equal(stripPageLoadPriority(160, 159), 15);
  assert.equal(stripPageLoadPriority(161, 159), 14);
  assert.equal(stripPageLoadPriority(159, 159), 16);
});

test("the buffer remains small and independent of total chapter length", () => {
  const range = getStripLoadWindow(50_000, 100_000);
  assert.equal(range.loadEnd - range.loadStart + 1, STRIP_LOAD_BEHIND + STRIP_LOAD_AHEAD + 1);
  assert.equal(range.unloadEnd - range.unloadStart + 1, 23);
});
