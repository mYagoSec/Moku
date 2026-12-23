import { test } from "node:test";
import assert from "node:assert/strict";
import type { Extension } from "#lib/server-adapters/types.ts";
import { groupExtensions } from "#lib/components/extensions/lib/extensionGrouping.ts";

function extension(name: string, lang: string, packageName = "example.pkg", repositoryId = "repo-a"): Extension {
  return {
    id: `${repositoryId}-${packageName}-${lang}`,
    repositoryId,
    name,
    lang,
    packageName,
    contentType: "MANGA",
  } as Extension;
}

test("catalogue groups and preserves all language variants regardless of global search preferences", () => {
  const groups = groupExtensions([
    extension("Example (EN)", "en"),
    extension("Example (PT-BR)", "pt-BR"),
    extension("Example (ALL)", "all"),
  ], ["pt-BR", "en", "all"]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].primary.lang, "pt-BR");
  assert.deepEqual(groups[0].variants.map((item) => item.lang), ["en", "all"]);
});

test("catalogue still separates different content types with the same display name", () => {
  const groups = groupExtensions([
    extension("Example (EN)", "en"),
    { ...extension("Example (PT-BR)", "pt-BR"), contentType: "NOVEL" } as Extension,
  ], ["en", "pt-BR"]);

  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((group) => group.primary.contentType), ["MANGA", "NOVEL"]);
});


test("same display name and package from different repositories remain independent groups", () => {
  const groups = groupExtensions([
    extension("Example (EN)", "en", "eu.example.reader", "repo-a"),
    extension("Example (EN)", "en", "eu.example.reader", "repo-b"),
    extension("Example (PT-BR)", "pt-br", "eu.example.reader", "repo-a"),
  ], ["pt-br", "en", "all"]);

  assert.equal(groups.length, 2);
  assert.notEqual(groups[0].key, groups[1].key);
  assert.deepEqual(groups.map((group) => group.primary.repositoryId), ["repo-a", "repo-b"]);
  assert.equal(groups.find((group) => group.primary.repositoryId === "repo-a")?.variants.length, 1);
});
