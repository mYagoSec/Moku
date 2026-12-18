import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compatibleQuickAddFolders,
  matchesResolvedSourceIdentity,
  quickAddFolderPath,
  sourceResultKey,
} from "#lib/components/browse/lib/quickAdd.ts";

const identity = { extensionId: "extension-7", sourceEntryId: "manga/123" };

test("builds a stable source key from extension ID and source entry ID", () => {
  assert.equal(sourceResultKey(identity), JSON.stringify(["extension-7", "manga/123"]));
  assert.equal(sourceResultKey({ extensionId: "extension-7", sourceEntryId: "" }), null);
  assert.notEqual(sourceResultKey(identity), sourceResultKey({ extensionId: "extension-8", sourceEntryId: "manga/123" }));
});

test("accepts only an exact resolved source identity with a real internal ID", () => {
  assert.equal(matchesResolvedSourceIdentity(identity, {
    id: "media-42", extensionId: "extension-7", externalId: "manga/123",
  }), true);
  assert.equal(matchesResolvedSourceIdentity(identity, {
    id: "media-42", extensionId: "extension-8", externalId: "manga/123",
  }), false);
  assert.equal(matchesResolvedSourceIdentity(identity, {
    id: "media-42", extensionId: "extension-7", externalId: "manga/124",
  }), false);
  assert.equal(matchesResolvedSourceIdentity(identity, {
    id: "", extensionId: "extension-7", externalId: "manga/123",
  }), false);
});

test("offers only custom folders compatible with the source content type", () => {
  const folders = [
    { id: "manga", name: "Manga", kind: "custom", parentFolderId: null, sortOrder: 2, contentTypes: ["MANGA"] },
    { id: "novels", name: "Novels", kind: "custom", parentFolderId: null, sortOrder: 1, contentTypes: ["NOVEL"] },
    { id: "all", name: "All media", kind: "custom", parentFolderId: null, sortOrder: 3, contentTypes: [] },
    { id: "saved", name: "Saved", kind: "system", parentFolderId: null, sortOrder: 0, contentTypes: [] },
  ];
  assert.deepEqual(
    compatibleQuickAddFolders(folders, "MANGA").map((folder) => folder.id),
    ["manga", "all"],
  );
  assert.deepEqual(
    compatibleQuickAddFolders(folders, "NOVEL").map((folder) => folder.id),
    ["novels", "all"],
  );
  assert.equal(compatibleQuickAddFolders(folders).length, 3);
});

test("shows nested folder paths and is safe with broken parent links or cycles", () => {
  const folders = [
    { id: "root", name: "Reading", kind: "custom", parentFolderId: null, sortOrder: 0, contentTypes: [] },
    { id: "child", name: "Favorites", kind: "custom", parentFolderId: "root", sortOrder: 1, contentTypes: [] },
  ];
  assert.equal(quickAddFolderPath(folders[1], folders), "Reading / Favorites");
  assert.equal(quickAddFolderPath({ ...folders[1], parentFolderId: "missing" }, folders), "Favorites");
  const cyclic = [{ ...folders[0], parentFolderId: "child" }, folders[1]];
  assert.equal(quickAddFolderPath(cyclic[1], cyclic), "Reading / Favorites");
});
