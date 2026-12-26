import { test } from "node:test";
import assert from "node:assert/strict";
import { dominantColorFromPixels } from "#lib/core/cover/coverDominantColor.ts";

test("calculates a dominant color from opaque image samples", () => {
  const pixels = new Uint8ClampedArray([
    200, 40, 30, 255,
    180, 50, 35, 255,
    210, 60, 40, 255,
    0, 0, 0, 0,
  ]);
  assert.equal(dominantColorFromPixels(pixels), "rgb(197, 50, 35)");
});

test("ignores transparent, nearly black and clipped white samples", () => {
  const pixels = new Uint8ClampedArray([
    0, 0, 0, 0,
    8, 8, 8, 255,
    255, 255, 255, 255,
  ]);
  assert.equal(dominantColorFromPixels(pixels), null);
});

test("returns null when there are no usable RGBA samples", () => {
  assert.equal(dominantColorFromPixels(new Uint8ClampedArray()), null);
});
