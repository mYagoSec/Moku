import type { MediaSource } from "#lib/server-adapters/types.ts";
import { canonicalLang } from "#lib/core/lang.ts";

/**
 * Selects the source row represented by a series route.
 *
 * Explicit @variant routes always win. For a legacy/base route, prefer the
 * installed route language on browse/preview pages, or the active attached
 * source when the route came from a library media ID.
 */
export function selectMediaSourceVariant(
  sources: readonly MediaSource[] | null | undefined,
  extensionId: string,
  externalId: string,
  language: string,
  preferActive = false,
): MediaSource | null {
  const at = extensionId.indexOf("@");
  const base = at < 0 ? extensionId : extensionId.slice(0, at);
  const variant = at < 0 ? null : extensionId.slice(at + 1) || null;
  const matching = (sources ?? []).filter((source) =>
    source.kind === "extension"
    && source.extensionId === base
    && source.externalId === externalId
  );

  if (variant) return matching.find((source) => source.sourceId === variant) ?? null;

  const languageMatch = matching.find((source) =>
    canonicalLang(source.extensionLang ?? "") === canonicalLang(language)
  );
  const active = matching.find((source) => source.active);
  return preferActive
    ? active ?? languageMatch ?? matching[0] ?? null
    : languageMatch ?? active ?? matching[0] ?? null;
}
