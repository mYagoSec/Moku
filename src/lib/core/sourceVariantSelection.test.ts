import { test } from "node:test";
import assert from "node:assert/strict";
import type { MediaSource } from "#lib/server-adapters/types.ts";
import { selectMediaSourceVariant } from "#lib/core/sourceVariantSelection.ts";

function source(sourceId: string, extensionLang: string, active = false): MediaSource {
  return {
    kind: "extension",
    extensionId: "97",
    sourceId,
    externalId: "berserk",
    extensionName: "Mangabal",
    extensionLang,
    active,
  } as unknown as MediaSource;
}

const variants = [
  source("1", "en", true),
  source("2", "pt-br", false),
];

test("base browse routes select the source matching the installed language", () => {
  assert.equal(selectMediaSourceVariant(variants, "97", "berserk", "pt-BR")?.sourceId, "2");
});

test("library media routes prefer their active attached source", () => {
  assert.equal(selectMediaSourceVariant(variants, "97", "berserk", "pt-BR", true)?.sourceId, "1");
});

test("explicit variant routes always select that exact source", () => {
  assert.equal(selectMediaSourceVariant(variants, "97@2", "berserk", "en", true)?.sourceId, "2");
});
