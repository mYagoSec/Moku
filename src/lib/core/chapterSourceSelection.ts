import type { MediaSource } from "#lib/server-adapters/types.ts";
import { canonicalLang } from "#lib/core/lang.ts";

export interface ChapterSourceRequest {
  extensionId: string;
  externalId: string;
  language: string;
  chaptersSyncedAt: string | null;
  available: boolean;
}

export interface InstalledLanguageVariant {
  id: string;
  lang: string;
  pkgName?: string;
}

function routeParts(extensionId: string): { base: string; variant: string | null } {
  const at = extensionId.indexOf("@");
  return at < 0 ? { base: extensionId, variant: null } : { base: extensionId.slice(0, at), variant: extensionId.slice(at + 1) || null };
}

function matchesSelectedSource(source: MediaSource, extensionId: string, externalId: string, language: string): boolean {
  if (source.kind !== "extension" || !source.extensionId || source.externalId !== externalId) return false;
  const route = routeParts(extensionId);
  return source.extensionId === route.base
    && (!route.variant || source.sourceId === route.variant)
    && canonicalLang(source.extensionLang) === canonicalLang(language);
}

function installedVariantsForSource(
  source: MediaSource | undefined,
  extensionId: string,
  installedVariants: readonly InstalledLanguageVariant[],
): InstalledLanguageVariant[] {
  if (!source?.packageName || routeParts(extensionId).variant || installedVariants.length === 0) return [];
  const base = routeParts(extensionId).base;
  return installedVariants.filter((variant) =>
    routeParts(variant.id).base === base && variant.pkgName === source.packageName
  );
}

function uniqueInstalledVariant(
  source: MediaSource | undefined,
  extensionId: string,
  language: string,
  installedVariants: readonly InstalledLanguageVariant[],
): string | null {
  const candidates = installedVariantsForSource(source, extensionId, installedVariants)
    .filter((variant) => canonicalLang(variant.lang) === canonicalLang(language));
  return candidates.length === 1 ? candidates[0].id : null;
}

function selectedRequest(
  sources: readonly MediaSource[],
  extensionId: string,
  externalId: string,
  language: string,
  installedVariants: readonly InstalledLanguageVariant[] = [],
): ChapterSourceRequest {
  const match = sources.find((source) => matchesSelectedSource(source, extensionId, externalId, language));
  const route = routeParts(extensionId);
  let resolvedExtensionId = extensionId;
  let inferredLanguageVariant = false;
  if (route.variant) {
    resolvedExtensionId = extensionId;
  } else if (match?.sourceId && match.sourceId !== "0") {
    resolvedExtensionId = route.base + "@" + match.sourceId;
  } else {
    const inferred = uniqueInstalledVariant(match, extensionId, language, installedVariants);
    if (inferred) {
      resolvedExtensionId = inferred;
      // The base ID may itself be the preferred language variant. It still needs
      // one refresh when this package registers multiple variants and the saved
      // source row has no variant identity.
      inferredLanguageVariant = installedVariantsForSource(match, extensionId, installedVariants).length > 1;
    }
  }
  return {
    extensionId: resolvedExtensionId,
    externalId,
    language: canonicalLang(language),
    // A legacy row with no variant ID may contain the preferred language's chapters.
    // Force one exact-variant resolve/sync before displaying that inventory.
    chaptersSyncedAt: inferredLanguageVariant ? null : match?.chaptersSyncedAt ?? null,
    available: match?.available ?? true,
  };
}

function requestForSource(source: MediaSource, installedVariants: readonly InstalledLanguageVariant[] = []): ChapterSourceRequest | null {
  if (source.kind !== "extension" || !source.extensionId || !source.externalId) return null;
  const inferred = source.sourceId && source.sourceId !== "0"
    ? null
    : uniqueInstalledVariant(source, source.extensionId, source.extensionLang ?? "unknown", installedVariants);
  const variant = source.sourceId && source.sourceId !== "0"
    ? source.extensionId + "@" + source.sourceId
    : inferred ?? source.extensionId;
  return {
    extensionId: variant,
    externalId: source.externalId,
    language: canonicalLang(source.extensionLang),
    chaptersSyncedAt: inferred && installedVariantsForSource(source, source.extensionId, installedVariants).length > 1
      ? null
      : source.chaptersSyncedAt ?? null,
    available: source.available,
  };
}

/** Explicit EN/PT-BR selections stay isolated; ALL combines attached enabled variants. */
export function buildChapterSourceRequests(
  sources: readonly MediaSource[] | null | undefined,
  selectedExtensionId: string,
  selectedExternalId: string,
  selectedLanguage: string,
  enabledLanguages: readonly string[],
  languageOrder: readonly string[],
  installedVariants: readonly InstalledLanguageVariant[] = [],
): ChapterSourceRequest[] {
  const rows = sources ?? [];
  const language = canonicalLang(selectedLanguage);
  if (language !== "all") return [selectedRequest(rows, selectedExtensionId, selectedExternalId, language, installedVariants)];

  const enabled = new Set(enabledLanguages.map(canonicalLang));
  const requests = new Map<string, ChapterSourceRequest>();
  for (const row of rows) {
    if (!row.extensionLang?.trim()) continue;
    const rowLanguage = canonicalLang(row.extensionLang);
    if (!enabled.has(rowLanguage) || !["all", "en", "pt-br"].includes(rowLanguage)) continue;
    const route = routeParts(selectedExtensionId);
    const isSelectedDefault = !route.variant && row.extensionId === route.base
      && row.externalId === selectedExternalId && rowLanguage === language;
    const request = isSelectedDefault
      ? selectedRequest(rows, selectedExtensionId, selectedExternalId, language, installedVariants)
      : requestForSource(row, installedVariants);
    if (request) requests.set(`${request.extensionId}\0${request.externalId}`, request);
  }
  const selected = selectedRequest(rows, selectedExtensionId, selectedExternalId, language, installedVariants);
  requests.set(`${selected.extensionId}\0${selected.externalId}`, selected);
  const order = [...new Set(languageOrder.map(canonicalLang))];
  return [...requests.values()].sort((a, b) => {
    const ai = order.indexOf(a.language), bi = order.indexOf(b.language);
    return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi)
      || a.extensionId.localeCompare(b.extensionId) || a.externalId.localeCompare(b.externalId);
  });
}
