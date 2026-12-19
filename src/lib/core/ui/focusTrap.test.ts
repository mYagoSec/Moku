import { test } from "node:test";
import assert from "node:assert/strict";
import { nextFocusTrapIndex } from "#lib/core/ui/focusTrap.ts";

test("wraps forward and backward focus at dialog boundaries", () => {
  assert.equal(nextFocusTrapIndex(0, 3, false), 1);
  assert.equal(nextFocusTrapIndex(1, 3, false), 2);
  assert.equal(nextFocusTrapIndex(2, 3, false), 0);
  assert.equal(nextFocusTrapIndex(0, 3, true), 2);
  assert.equal(nextFocusTrapIndex(2, 3, true), 1);
  assert.equal(nextFocusTrapIndex(1, 3, true), 0);
});

test("chooses the correct edge when focus is outside and handles empty dialogs", () => {
  assert.equal(nextFocusTrapIndex(-1, 3, false), 0);
  assert.equal(nextFocusTrapIndex(-1, 3, true), 2);
  assert.equal(nextFocusTrapIndex(3, 3, false), 0);
  assert.equal(nextFocusTrapIndex(3, 3, true), 2);
  assert.equal(nextFocusTrapIndex(0, 0, false), -1);
});
