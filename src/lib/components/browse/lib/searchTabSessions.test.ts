import { test } from "node:test";
import assert from "node:assert/strict";
import { canRestorePopularScrollTop } from "#lib/components/browse/lib/searchTabSessions.ts";

test("Popular restores its cached scroll position while more sources continue loading", () => {
  assert.equal(canRestorePopularScrollTop(640, 900, true), true);
});

test("Popular waits only when cached results do not yet reach the saved position", () => {
  assert.equal(canRestorePopularScrollTop(640, 420, true), false);
});

test("Popular clamps the saved position after loading is complete", () => {
  assert.equal(canRestorePopularScrollTop(640, 420, false), true);
});
