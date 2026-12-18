import { test } from "node:test";
import assert from "node:assert/strict";
import type { Extension } from "#lib/server-adapters/types.ts";
import { groupExtensions } from "./extensionGrouping.ts";

function variant(id: string, lang: string): Extension {
  return {
    id,
    repositoryId: "xcomic-repo",
    packageName: "com.xcomic",
    name: "XComic",
    displayName: `XComic ${lang}`,
    version: "1.0.0",
    contentType: "MANGA",
    lang,
    iconUrl: null,
    isNsfw: false,
    supportsLatest: true,
    apkUrl: null,
    jarUrl: null,
    jarPath: null,
    installed: true,
    enabled: true,
    discoveredAt: "2026-01-01T00:00:00Z",
    installedAt: "2026-01-01T00:00:00Z",
    installedVersion: "1.0.0",
    needsUpdate: false,
  };
}

test("same-package All, English and PT-BR variants remain separate and follow global priority", () => {
  const groups = groupExtensions(
    [
      variant("xcomic-all", "all"),
      variant("xcomic-en", "en"),
      variant("xcomic-pt", "pt_BR"),
      variant("xcomic-ja", "ja"),
    ],
    ["all", "en", "pt-br"],
    ["pt-br", "en", "all"],
  );

  assert.equal(groups.length, 1);
  assert.equal(groups[0].primary.id, "xcomic-pt");
  assert.deepEqual(groups[0].variants.map((item) => item.id), ["xcomic-en", "xcomic-all"]);
});

test("disabled language variants are hidden without disabling the All variant", () => {
  const groups = groupExtensions(
    [
      variant("xcomic-all", "all"),
      variant("xcomic-en", "en"),
      variant("xcomic-pt", "pt-br"),
    ],
    ["all", "pt-br"],
    ["pt-br", "en", "all"],
  );

  assert.equal(groups.length, 1);
  assert.equal(groups[0].primary.id, "xcomic-pt");
  assert.deepEqual(groups[0].variants.map((item) => item.id), ["xcomic-all"]);
});
