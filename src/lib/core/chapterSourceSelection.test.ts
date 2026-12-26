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
const enabled = ["all", "en", "pt-br"], order = ["pt-br", "en", "all"];

test("Portuguese and English selections stay on their exact variants", () => {
 const pt = buildChapterSourceRequests(variants, "42@10", "naruto", "pt-BR", enabled, order);
 const en = buildChapterSourceRequests(variants, "42@20", "naruto", "en", enabled, order);
 assert.deepEqual(pt.map(x => [x.extensionId,x.language]), [["42@10","pt-br"]]);
 assert.deepEqual(en.map(x => [x.extensionId,x.language]), [["42@20","en"]]);
});

test("ALL combines enabled variants in configured priority order", () => {
 const result = buildChapterSourceRequests(variants, "42@30", "naruto", "all", enabled, order);
 assert.deepEqual(result.map(x => [x.extensionId,x.language]), [["42@10","pt-br"],["42@20","en"],["42@30","all"]]);
});

test("ALL excludes disabled and unsupported languages while retaining the selected source", () => {
 const result = buildChapterSourceRequests(variants, "42@30", "naruto", "all", ["all","en"], ["en","all"]);
 assert.deepEqual(result.map(x => [x.extensionId,x.language]), [["42@20","en"],["42@30","all"]]);
});

test("legacy base routes keep the exact attached language variant", () => {
 const pt = buildChapterSourceRequests(variants, "42", "naruto", "pt-BR", enabled, order);
 const en = buildChapterSourceRequests(variants, "42", "naruto", "en", enabled, order);
 assert.deepEqual(pt.map(x => [x.extensionId,x.language]), [["42@10","pt-br"]]);
 assert.deepEqual(en.map(x => [x.extensionId,x.language]), [["42@20","en"]]);
});

test("legacy rows missing sourceId infer one unique installed variant by language and package", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "naruto", extensionLang: "pt-br" });
 const installed = [
  { id: "42", lang: "en", pkgName: "org.example.reader" },
  { id: "42@10", lang: "pt-br", pkgName: "org.example.reader" },
 ];
 const result = buildChapterSourceRequests([legacy], "42", "naruto", "pt-br", enabled, order, installed);
 assert.equal(result[0].extensionId, "42@10");
 assert.equal(result[0].language, "pt-br");
});

test("inferring a missing PT-BR variant forces one exact-variant inventory refresh", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "naruto", extensionLang: "pt-br" });
 const installed = [
  { id: "42", lang: "en", pkgName: "org.example.reader" },
  { id: "42@10", lang: "pt-br", pkgName: "org.example.reader" },
 ];
 const result = buildChapterSourceRequests([legacy], "42", "naruto", "pt-br", enabled, order, installed);
 assert.equal(result[0].extensionId, "42@10");
 assert.equal(result[0].chaptersSyncedAt, null);
});

test("ALL refreshes a legacy row when its missing language variant is inferred", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "naruto", extensionLang: "pt-br" });
 const installed = [
  { id: "42", lang: "en", pkgName: "org.example.reader" },
  { id: "42@10", lang: "pt-br", pkgName: "org.example.reader" },
 ];
 const result = buildChapterSourceRequests([legacy], "42", "naruto", "all", enabled, order, installed);
 const portuguese = result.find((request) => request.language === "pt-br");
 assert.ok(portuguese);
 assert.equal(portuguese.extensionId, "42@10");
 assert.equal(portuguese.chaptersSyncedAt, null);
});
test("a single installed variant does not force repeated inventory refresh", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "novel-1", extensionLang: "pt-br" });
 const installed = [{ id: "42", lang: "pt-br", pkgName: "org.example.reader" }];
 const result = buildChapterSourceRequests([legacy], "42", "novel-1", "pt-br", enabled, order, installed);
 assert.equal(result[0].extensionId, "42");
 assert.equal(result[0].chaptersSyncedAt, legacy.chaptersSyncedAt);
});

test("a package-less legacy source never infers a repository variant", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "naruto", extensionLang: "pt-br", packageName: "" });
 const installed = [{ id: "42@10", lang: "pt-br", pkgName: "org.example.reader" }];
 const result = buildChapterSourceRequests([legacy], "42", "naruto", "pt-br", enabled, order, installed);
 assert.equal(result[0].extensionId, "42");
 assert.equal(result[0].chaptersSyncedAt, legacy.chaptersSyncedAt);
});

test("ambiguous legacy language variants are not guessed", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "naruto", extensionLang: "pt-br" });
 const installed = [
  { id: "42@10", lang: "pt-br", pkgName: "org.example.reader" },
  { id: "42@11", lang: "pt-br", pkgName: "org.example.reader" },
 ];
 assert.equal(buildChapterSourceRequests([legacy], "42", "naruto", "pt-br", enabled, order, installed)[0].extensionId, "42");
});

test("legacy rows never infer a variant from another package", () => {
 const legacy = source({ extensionId: "42", sourceId: null, externalId: "naruto", extensionLang: "pt-br" });
 const installed = [{ id: "42@10", lang: "pt-br", pkgName: "org.other.reader" }];
 assert.equal(buildChapterSourceRequests([legacy], "42", "naruto", "pt-br", enabled, order, installed)[0].extensionId, "42");
});
