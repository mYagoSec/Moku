import { test } from "node:test";
import assert from "node:assert/strict";
import { nextMenuItemIndex } from "#lib/core/ui/menuNavigation.ts";

test("moves between enabled menu items and skips separator or disabled positions", () => {
  const enabled = [0, 2, 4];
  assert.equal(nextMenuItemIndex(0, enabled, 1), 2);
  assert.equal(nextMenuItemIndex(2, enabled, 1), 4);
  assert.equal(nextMenuItemIndex(4, enabled, 1), 0);
  assert.equal(nextMenuItemIndex(4, enabled, -1), 2);
  assert.equal(nextMenuItemIndex(0, enabled, -1), 4);
});

test("chooses the first or last enabled item when focus is outside the list", () => {
  assert.equal(nextMenuItemIndex(-1, [1, 3], 1), 1);
  assert.equal(nextMenuItemIndex(-1, [1, 3], -1), 3);
  assert.equal(nextMenuItemIndex(2, [], 1), -1);
});
