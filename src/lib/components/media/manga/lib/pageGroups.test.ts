import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPageGroups } from "#lib/components/media/manga/lib/pageGroups.ts";

test("offset and non-offset groups contain every physical page exactly once", () => {
  for (let pageCount = 0; pageCount <= 128; pageCount++) {
    const urls = Array.from({ length: pageCount }, (_, index) => `page-${index + 1}`);
    for (const offset of [false, true]) {
      const groups = buildPageGroups(urls, offset);
      const flattened = groups.flat();

      assert.deepEqual(
        flattened,
        Array.from({ length: pageCount }, (_, index) => index + 1),
        `page inventory mismatch for count=${pageCount}, offset=${offset}`,
      );
      assert.ok(groups.every(group => group.length >= 1 && group.length <= 2));
      assert.equal(new Set(flattened).size, pageCount);
    }
  }
});

test("offset spread grouping does not invent a second page for a one-page chapter", () => {
  assert.deepEqual(buildPageGroups(["only-page"], true), [[1]]);
  assert.deepEqual(buildPageGroups([], true), []);
});

test("offset and non-offset grouping preserve the intended first spreads", () => {
  assert.deepEqual(buildPageGroups(["1", "2", "3", "4", "5"], false), [[1], [2, 3], [4, 5]]);
  assert.deepEqual(buildPageGroups(["1", "2", "3", "4", "5"], true), [[1], [2], [3, 4], [5]]);
});
