import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveDefaultLibraryTab } from "#lib/core/libraryDefaultFolder.ts";

test("uses the favorite folder when it still exists", () => {
  assert.equal(resolveDefaultLibraryTab("folder-a", ["folder-a", "folder-b"]), "folder-a");
});

test("does not select a stale or deleted favorite", () => {
  assert.equal(resolveDefaultLibraryTab("folder-gone", ["folder-a"]), null);
  assert.equal(resolveDefaultLibraryTab(null, ["folder-a"]), null);
  assert.equal(resolveDefaultLibraryTab(undefined, []), null);
});
