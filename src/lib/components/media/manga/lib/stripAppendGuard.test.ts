import { test } from "node:test";
import assert from "node:assert/strict";
import { isStripAppendCurrent, type StripAppendIdentity } from "#lib/components/media/manga/lib/stripAppendGuard.ts";

const request: StripAppendIdentity = {
  generation: 4,
  mediaId: "media-1",
  activeChapterId: "chapter-1",
  lastChunkId: "chapter-2",
  nextChapterId: "chapter-3",
};

test("an unchanged reader position can accept its fetched next chapter", () => {
  assert.equal(isStripAppendCurrent(request, { ...request }), true);
});

for (const [name, patch] of [
  ["reader generation changed", { generation: 5 }],
  ["media changed", { mediaId: "media-2" }],
  ["active chapter changed", { activeChapterId: "chapter-9" }],
  ["last strip chunk changed", { lastChunkId: "chapter-3" }],
  ["next chapter changed after list update", { nextChapterId: "chapter-4" }],
  ["reader identity became unavailable", { mediaId: null }],
] as const) {
  test(`a stale append is rejected when ${name}`, () => {
    assert.equal(isStripAppendCurrent(request, { ...request, ...patch }), false);
  });
}
