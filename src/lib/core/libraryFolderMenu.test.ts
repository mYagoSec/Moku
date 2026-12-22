import { test } from "node:test";
import assert from "node:assert/strict";
import { orderLibraryContextFolders } from "#lib/core/libraryFolderMenu.ts";

test("puts the active folder first and keeps all other folders in saved order", () => {
  const folders = [
    { id: "pinned-b", name: "Pinned B" },
    { id: "current", name: "Current" },
    { id: "default", name: "Default" },
    { id: "last", name: "Last" },
  ];

  const ordered = orderLibraryContextFolders(folders, "current");

  assert.deepEqual(ordered.map(folder => folder.id), ["current", "pinned-b", "default", "last"]);
  assert.deepEqual(folders.map(folder => folder.id), ["pinned-b", "current", "default", "last"]);
});

test("keeps saved folder order when there is no active folder or the active ID is stale", () => {
  const folders = [{ id: "one" }, { id: "two" }, { id: "three" }];

  assert.deepEqual(orderLibraryContextFolders(folders, null), folders);
  assert.deepEqual(orderLibraryContextFolders(folders, "missing"), folders);
});
