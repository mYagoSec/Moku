import { test } from "node:test";
import assert from "node:assert/strict";
import {
  horizontalRailScrollLeft,
  shouldShowKeywordSource,
  shouldStartHorizontalRailDrag,
} from "#lib/components/browse/lib/searchRails.ts";

test("only-with-results keeps requests visible while loading but hides empty and failed sources when done", () => {
  assert.equal(shouldShowKeywordSource(true, 0, true), true);
  assert.equal(shouldShowKeywordSource(true, 1, false), true);
  assert.equal(shouldShowKeywordSource(true, 0, false), false);
  assert.equal(shouldShowKeywordSource(false, 0, false), true);
  assert.equal(shouldShowKeywordSource(false, 0, true), true);
});

test("horizontal rail drag requires a small pointer movement threshold", () => {
  assert.equal(shouldStartHorizontalRailDrag(120, 123), false);
  assert.equal(shouldStartHorizontalRailDrag(120, 125), true);
  assert.equal(shouldStartHorizontalRailDrag(120, 115), true);
});

test("dragging the mouse moves only the active rail and clamps its left edge", () => {
  assert.equal(horizontalRailScrollLeft(300, 100, 150), 250);
  assert.equal(horizontalRailScrollLeft(300, 150, 100), 350);
  assert.equal(horizontalRailScrollLeft(10, 100, 200), 0);
});
