import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSeekReleaseSlot, SeekActivationGuard } from "#lib/components/media/manga/lib/seekActivation.ts";

test("the native click after pointer-up is consumed instead of seeking twice", () => {
  const guard = new SeekActivationGuard();
  guard.beginPointer(7);

  assert.equal(guard.finishPointer(7), true);
  assert.equal(guard.consumeClick(), true);
  assert.equal(guard.consumeClick(), false);
});

test("keyboard activation without a preceding pointer gesture is preserved", () => {
  const guard = new SeekActivationGuard();

  assert.equal(guard.consumeClick(), false);
});

test("an unrelated pointer cannot finish the active seek gesture", () => {
  const guard = new SeekActivationGuard();
  guard.beginPointer(7);

  assert.equal(guard.finishPointer(8), false);
  assert.equal(guard.finishPointer(7), true);
  assert.equal(guard.consumeClick(), true);
});

test("a cancelled gesture can clear its pending click guard", () => {
  const guard = new SeekActivationGuard();
  guard.beginPointer(7);
  assert.equal(guard.finishPointer(7), true);
  guard.clearClickPending();

  assert.equal(guard.consumeClick(), false);
});

test("the segment under the pointer at release wins over a stale hover segment", () => {
  assert.equal(resolveSeekReleaseSlot(20, 15), 20);
});

test("drag release outside the bar keeps the last hovered segment", () => {
  assert.equal(resolveSeekReleaseSlot(null, 15), 15);
});

test("release without a segment or hover target does not seek", () => {
  assert.equal(resolveSeekReleaseSlot(null, null), null);
});
