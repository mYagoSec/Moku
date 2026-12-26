import type { MediaSource } from "#lib/server-adapters/types.ts";
import { canonicalLang } from "#lib/core/lang.ts";

export interface ChapterSourceRequest {
  extensionId: string;
  externalId: string;
  language: string;
  chaptersSyncedAt: string | null;
  available: boolean;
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

function selectedRequest(sources: readonly MediaSource[], extensionId: string, externalId: string, language: string): ChapterSourceRequest {
  const match = sources.find((source) => matchesSelectedSource(source, extensionId, externalId, language));
  const route = routeParts(extensionId);
  // A legacy/base route can point at a non-default language variant. Preserve the
  // exact source ID from the attached media source instead of silently resolving
  // the extension's preferred (possibly English) variant on the server.
  const resolvedExtensionId = !route.variant && match?.sourceId && match.sourceId !== "0"
    ? `${route.base}@${match.sourceId}`
    : extensionId;
  return { extensionId: resolvedExtensionId, externalId, language: canonicalLang(language), chaptersSyncedAt: match?.chaptersSyncedAt ?? null, available: match?.available ?? true };
}

function requestForSource(source: MediaSource): ChapterSourceRequest | null {
  if (source.kind !== "extension" || !source.extensionId || !source.externalId) return null;
  const variant = source.sourceId && source.sourceId !== "0" ? `@${source.sourceId}` : "";
  return { extensionId: `${source.extensionId}${variant}`, externalId: source.externalId, language: canonicalLang(source.extensionLang), chaptersSyncedAt: source.chaptersSyncedAt ?? null, available: source.available };
}

/** Explicit EN/PT-BR selections stay isolated; ALL combines attached enabled variants. */
export function buildChapterSourceRequests(
  sources: readonly MediaSource[] | null | undefined,
  selectedExtensionId: string,
  selectedExternalId: string,
  selectedLanguage: string,
  enabledLanguages: readonly string[],
  languageOrder: readonly string[],
): ChapterSourceRequest[] {
  const rows = sources ?? [];
  const language = canonicalLang(selectedLanguage);
  if (language !== "all") return [selectedRequest(rows, selectedExtensionId, selectedExternalId, language)];

  const enabled = new Set(enabledLanguages.map(canonicalLang));
  const requests = new Map<string, ChapterSourceRequest>();
  for (const row of rows) {
    if (!row.extensionLang?.trim()) continue;
    const rowLanguage = canonicalLang(row.extensionLang);
    if (!enabled.has(rowLanguage) || !["all", "en", "pt-br"].includes(rowLanguage)) continue;
    const isSelectedDefault = !selectedExtensionId.includes("@")
      && row.extensionId === routeParts(selectedExtensionId).base
      && row.externalId === selectedExternalId
      && rowLanguage === language
    const request = isSelectedDefault
      ? selectedRequest(rows, selectedExtensionId, selectedExternalId, language)
      : requestForSource(row);
    if (request) requests.set(`${request.extensionId}\0${request.externalId}`, request);
  }
  const selected = selectedRequest(rows, selectedExtensionId, selectedExternalId, language);
  requests.set(`${selected.extensionId}\0${selected.externalId}`, selected);

  const order = [...new Set(languageOrder.map(canonicalLang))];
  return [...requests.values()].sort((a, b) => {
    const ai = order.indexOf(a.language), bi = order.indexOf(b.language);
    return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi)
      || a.extensionId.localeCompare(b.extensionId) || a.externalId.localeCompare(b.externalId);
  });
}
