import { test } from "node:test";
import assert from "node:assert/strict";
import { centeredListScrollTop } from "./chapterPickerScroll.ts";

test("centers the active chapter row inside the picker list", () => {
  assert.equal(centeredListScrollTop(400, 40, 200, 800), 320);
});

test("clamps the first and last rows to the list scroll boundaries", () => {
  assert.equal(centeredListScrollTop(0, 40, 200, 800), 0);
  assert.equal(centeredListScrollTop(900, 40, 200, 800), 800);
});

test("does not scroll a list that already fits its viewport", () => {
  assert.equal(centeredListScrollTop(30, 20, 200, 0), 0);
});

test("keeps fractional positions and rejects invalid geometry safely", () => {
  assert.equal(centeredListScrollTop(100.5, 19, 80, 200), 70);
  assert.equal(centeredListScrollTop(Number.NaN, 20, 100, 200), 0);
});
