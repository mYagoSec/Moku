import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSourceMigrationPersistence } from "#lib/core/persistence/sourceMigration.ts";
import type { SourceMigrationDraft, SourceMigrationJobResume } from "#lib/components/extensions/lib/sourceMigrationDraft.ts";

const draft: SourceMigrationDraft = {
  version: 1, sourceId: "original", mangaIds: ["one"], phase: "review",
  selectedTargetIds: ["target"], selectedLang: "en", completedTaskKeys: [], entries: [],
};
const resume: SourceMigrationJobResume = {
  version: 1, sourceId: "original", mangaIds: ["one"], jobId: null, previousJobId: "4",
  reviewedItems: [{ mediaId: "one", toExtensionId: "target", toExternalId: "/one" }],
  reviewDraft: draft, carriedMediaIds: [],
  oldChaptersByMediaId: { one: [{ id: "chapter-1", number: 1 }] },
};

test("restores a review and preflight job snapshot for the same server", () => {
  const value = normalizeSourceMigrationPersistence({
    version: 1, serverUrl: "http://127.0.0.1:6007", updatedAt: 123, draft, jobResume: resume,
  }, "http://127.0.0.1:6007");
  assert.equal(value?.draft?.sourceId, "original");
  assert.equal(value?.jobResume?.jobId, null);
  assert.equal(value?.jobResume?.reviewedItems[0].toExternalId, "/one");
});

test("never restores a snapshot from a different server", () => {
  assert.equal(normalizeSourceMigrationPersistence({
    version: 1, serverUrl: "http://old-server", updatedAt: 1, draft, jobResume: null,
  }, "http://new-server"), null);
});

test("rejects malformed and empty snapshots", () => {
  assert.equal(normalizeSourceMigrationPersistence({ version: 1, serverUrl: "server" }, "server"), null);
  assert.equal(normalizeSourceMigrationPersistence({
    version: 1, serverUrl: "server", draft: { ...draft, mangaIds: [] }, jobResume: null,
  }, "server"), null);
  assert.equal(normalizeSourceMigrationPersistence({
    version: 1, serverUrl: "server", draft: null, jobResume: { ...resume, reviewedItems: [] },
  }, "server"), null);
});
