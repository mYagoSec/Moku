import { test } from "node:test";
import assert from "node:assert/strict";
import type { MediaSource } from "#lib/server-adapters/types.ts";
import { buildChapterSourceRequests } from "#lib/core/chapterSourceSelection.ts";

function source(overrides: Partial<MediaSource> & Pick<MediaSource, "extensionId" | "sourceId" | "externalId" | "extensionLang">): MediaSource {
  return { id: `${overrides.extensionId}-${overrides.sourceId ?? "default"}`, kind: "extension", extensionName: "Reader", extensionIconUrl: null, packageName: "org.example.reader", title: "Naruto", coverUrl: null, active: false, priority: 0, chapterCount: 0, available: true, extensionRemovedAt: null, chaptersSyncedAt: "2026-12-25T00:00:00Z", addedAt: "2026-12-25T00:00:00Z", ...overrides };
}
const variants = [
 source({ extensionId: "42", sourceId: "10", externalId: "naruto", extensionLang: "pt-br" }),
 source({ extensionId: "42", sourceId: "20", externalId: "naruto", extensionLang: "en" }),
 source({ extensionId: "42", sourceId: "30", externalId: "naruto", extensionLang: "all" }),
 source({ extensionId: "42", sourceId: "40", externalId: "naruto", extensionLang: "fr" }),
];

test("Portuguese and English selections stay on their exact variants", () => {
 const pt = buildChapterSourceRequests(variants, "42@10", "naruto", "pt-BR", ["all","en","pt-br"], ["pt-br","en","all"]);
 const en = buildChapterSourceRequests(variants, "42@20", "naruto", "en", ["all","en","pt-br"], ["pt-br","en","all"]);
 assert.deepEqual(pt.map(x => [x.extensionId,x.language]), [["42@10","pt-br"]]);
 assert.deepEqual(en.map(x => [x.extensionId,x.language]), [["42@20","en"]]);
});

test("ALL combines enabled ALL/EN/PT-BR variants in configured priority order", () => {
 const result = buildChapterSourceRequests(variants, "42@30", "naruto", "all", ["all","en","pt-br"], ["pt-br","en","all"]);
 assert.deepEqual(result.map(x => [x.extensionId,x.language]), [["42@10","pt-br"],["42@20","en"],["42@30","all"]]);
});

test("ALL excludes disabled and unsupported languages while retaining the selected source", () => {
 const result = buildChapterSourceRequests(variants, "42@30", "naruto", "all", ["all","en"], ["en","all"]);
 assert.deepEqual(result.map(x => [x.extensionId,x.language]), [["42@20","en"],["42@30","all"]]);
});

test("legacy base routes keep the exact attached language variant", () => {
 const pt = buildChapterSourceRequests(variants, "42", "naruto", "pt-BR", ["all","en","pt-br"], ["pt-br","en","all"]);
 const en = buildChapterSourceRequests(variants, "42", "naruto", "en", ["all","en","pt-br"], ["pt-br","en","all"]);
 assert.deepEqual(pt.map(x => [x.extensionId,x.language]), [["42@10","pt-br"]]);
 assert.deepEqual(en.map(x => [x.extensionId,x.language]), [["42@20","en"]]);
});
