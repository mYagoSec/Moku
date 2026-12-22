import { test } from "node:test";
import assert from "node:assert/strict";
import { zoomPanOffset } from "#lib/components/media/manga/lib/zoomHelpers.ts";

test("zoomPanOffset preserves the requested on-screen pan with layout zoom", () => {
  assert.equal(zoomPanOffset(12.5, 1.25), 10);
  assert.equal(zoomPanOffset(-30, 0.75), -40);
});

test("zoomPanOffset preserves fractional pan offsets", () => {
  assert.equal(zoomPanOffset(7.5, 1.5), 5);
  assert.equal(zoomPanOffset(-2.25, 1.5), -1.5);
});

test("zoomPanOffset safely handles invalid zoom values", () => {
  assert.equal(zoomPanOffset(18, 0), 18);
  assert.equal(zoomPanOffset(-9, Number.NaN), -9);
  assert.equal(zoomPanOffset(4, Number.POSITIVE_INFINITY), 4);
});
