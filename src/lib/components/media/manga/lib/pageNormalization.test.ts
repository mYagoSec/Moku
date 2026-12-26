import { test } from "node:test";
import assert from "node:assert/strict";
import { medianPortraitAspect, shouldNormalizePortraitAspect } from "./pageNormalization.ts";

test("median uses portrait pages and ignores landscape spreads", () => {
  assert.equal(medianPortraitAspect([0.66, 1.48, 0.68, 0.67, 1.9]), 0.67);
});
test("requires enough portrait samples before choosing a target", () => {
  assert.equal(medianPortraitAspect([0.66, 0.67]), null);
  assert.equal(medianPortraitAspect([0.66, 0.67, 0.68]), 0.67);
});
test("only minor portrait aspect differences are normalized", () => {
  assert.equal(shouldNormalizePortraitAspect(0.70, 0.67), true);
  assert.equal(shouldNormalizePortraitAspect(0.82, 0.67), false);
  assert.equal(shouldNormalizePortraitAspect(1.45, 0.67), false);
});
