import { test } from "node:test";
import { canonicalLang } from "#lib/core/lang.ts";
import assert from "node:assert/strict";
import {
  filterEnabledSources,
  filterSourcesByPreferredLanguage,
  normalizeSourceParticipationSettings,
  setSourceEnabled,
  normalizeGlobalSourceLanguageSettings,
  filterSourcesByGlobalLanguages,
  orderSourcesByGlobalLanguage,
} from "#lib/components/browse/lib/sourceParticipation.ts";

test("legacy search exclusions remain search-only and Popular defaults to all enabled", () => {
  const migrated = normalizeSourceParticipationSettings({
    disabledSearchSourceIds: ["source-en", "source-legacy"],
  });

  assert.deepEqual(migrated, {
    disabledPopularSourceIds: [],
    disabledSearchSourceIds: ["source-en", "source-legacy"],
  });
});

test("separate saved lists are normalized without merging", () => {
  const migrated = normalizeSourceParticipationSettings({
    disabledPopularSourceIds: ["popular-a", "popular-a", " ", 7],
    disabledSearchSourceIds: ["search-b", "search-c", "search-b"],
  });

  assert.deepEqual(migrated.disabledPopularSourceIds, ["popular-a"]);
  assert.deepEqual(migrated.disabledSearchSourceIds, ["search-b", "search-c"]);
});

test("Popular and global search derive different source pools independently", () => {
  const sources = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const settings = normalizeSourceParticipationSettings({
    disabledPopularSourceIds: ["a"],
    disabledSearchSourceIds: ["c"],
  });

  assert.deepEqual(filterEnabledSources(sources, settings.disabledPopularSourceIds), [{ id: "b" }, { id: "c" }]);
  assert.deepEqual(filterEnabledSources(sources, settings.disabledSearchSourceIds), [{ id: "a" }, { id: "b" }]);
});

test("changing Popular participation never mutates global search exclusions", () => {
  const settings = normalizeSourceParticipationSettings({
    disabledPopularSourceIds: ["a"],
    disabledSearchSourceIds: ["b"],
  });
  const popular = setSourceEnabled(settings.disabledPopularSourceIds, "c", false);
  const search = settings.disabledSearchSourceIds;

  assert.deepEqual(popular, ["a", "c"]);
  assert.deepEqual(search, ["b"]);
});

test("changing global search participation never mutates Popular exclusions", () => {
  const settings = normalizeSourceParticipationSettings({
    disabledPopularSourceIds: ["a"],
    disabledSearchSourceIds: ["b"],
  });
  const search = setSourceEnabled(settings.disabledSearchSourceIds, "c", false);
  const popular = settings.disabledPopularSourceIds;

  assert.deepEqual(search, ["b", "c"]);
  assert.deepEqual(popular, ["a"]);
});

test("enabling a source removes only that source from the selected disabled list", () => {
  assert.deepEqual(setSourceEnabled(["a", "b"], "a", true), ["b"]);
  assert.deepEqual(setSourceEnabled(["a"], "a", true), []);
});


test("Popular follows the preferred language and keeps ALL sources available", () => {
  const sources = [
    { id: "en", lang: "en" },
    { id: "pt", lang: "pt-BR" },
    { id: "all", lang: "ALL" },
    { id: "ja", lang: "ja" },
  ];

  assert.deepEqual(
    filterSourcesByPreferredLanguage(sources, "pt-br").map((source) => source.id),
    ["pt", "all"],
  );
  assert.deepEqual(
    filterSourcesByPreferredLanguage(sources, "all").map((source) => source.id),
    ["en", "pt", "all", "ja"],
  );
});

test("Popular falls back to the first available language when the preference is unavailable", () => {
  const sources = [
    { id: "ja", lang: "ja" },
    { id: "en", lang: "en" },
    { id: "all", lang: "all" },
  ];

  assert.deepEqual(
    filterSourcesByPreferredLanguage(sources, "pt").map((source) => source.id),
    ["en", "all"],
  );
});

test("Popular keeps ALL-only source pools for any concrete language preference", () => {
  const sources = [{ id: "all-a", lang: "multi" }, { id: "all-b", lang: "ALL" }];
  assert.deepEqual(filterSourcesByPreferredLanguage(sources, "pt").map((source) => source.id), ["all-a", "all-b"]);
});


test("global language defaults enable All, English and PT-BR in PT-BR-first order", () => {
  const settings = normalizeGlobalSourceLanguageSettings(undefined, undefined);
  assert.deepEqual(settings.enabledExtensionLangs, ["pt-br", "en", "all"]);
  assert.deepEqual(settings.extensionLanguageOrder, ["pt-br", "en", "all"]);
});

test("global language settings normalize aliases and keep a complete priority order", () => {
  const settings = normalizeGlobalSourceLanguageSettings(
    ["ALL", "EN", "pt_BR", "ja", "en"],
    ["en", "pt_BR"],
  );
  assert.deepEqual(settings.enabledExtensionLangs, ["en", "pt-br", "all"]);
  assert.deepEqual(settings.extensionLanguageOrder, ["en", "pt-br", "all"]);
});

test("invalid or empty language preferences fall back to supported defaults", () => {
  const settings = normalizeGlobalSourceLanguageSettings(["ja", "fr"], ["ja"]);
  assert.deepEqual(settings.enabledExtensionLangs, ["pt-br", "en", "all"]);
  assert.deepEqual(settings.extensionLanguageOrder, ["pt-br", "en", "all"]);
});

test("global source filtering retains separately enabled variants and hides other languages", () => {
  const sources = [
    { id: "xcomic-all", lang: "ALL" },
    { id: "xcomic-en", lang: "en" },
    { id: "xcomic-pt", lang: "pt_BR" },
    { id: "xcomic-ja", lang: "ja" },
  ];
  const settings = normalizeGlobalSourceLanguageSettings(
    ["all", "en", "pt-br"],
    ["pt-br", "en", "all"],
  );
  const filtered = filterSourcesByGlobalLanguages(sources, settings.enabledExtensionLangs);
  assert.deepEqual(filtered.map((source) => source.id), ["xcomic-all", "xcomic-en", "xcomic-pt"]);
  assert.deepEqual(
    orderSourcesByGlobalLanguage(filtered, settings.extensionLanguageOrder).map((source) => source.id),
    ["xcomic-pt", "xcomic-en", "xcomic-all"],
  );
});

test("All does not act as a wildcard for individually enabled variants", () => {
  const sources = [
    { id: "all", lang: "all" },
    { id: "en", lang: "en" },
    { id: "pt", lang: "pt-br" },
  ];
  assert.deepEqual(
    filterSourcesByGlobalLanguages(sources, ["all", "pt-br"]).map((source) => source.id),
    ["all", "pt"],
  );
});

test("LNReader Portuguese language labels are treated as PT-BR", () => {
  assert.equal(canonicalLang("Português"), "pt-br");
  assert.equal(canonicalLang("portugues"), "pt-br");
});
