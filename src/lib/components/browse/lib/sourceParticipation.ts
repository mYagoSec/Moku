import { canonicalLang, LANG_ALL } from "#lib/core/lang.ts";

export interface SourceParticipationSettings {
  disabledPopularSourceIds: string[];
  disabledSearchSourceIds: string[];
}

function normalizeSourceIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (id) seen.add(id);
  }
  return [...seen];
}

/**
 * Old settings only stored disabledSearchSourceIds. Preserve that search choice,
 * while leaving Popular fully enabled on first launch after this migration.
 */
export function normalizeSourceParticipationSettings(value: unknown): SourceParticipationSettings {
  const settings = value && typeof value === "object"
    ? value as Record<string, unknown>
    : {};
  return {
    disabledPopularSourceIds: normalizeSourceIds(settings.disabledPopularSourceIds),
    disabledSearchSourceIds: normalizeSourceIds(settings.disabledSearchSourceIds),
  };
}

/**
 * Applies the global preferred extension language to a source pool.
 * Multi-language sources (ALL) remain eligible for every preference. If no
 * installed source matches the preference, mirror Keyword search's fallback
 * to the first available concrete language instead of showing an empty feed.
 */
export function filterSourcesByPreferredLanguage<T extends { lang: string }>(
  sources: readonly T[],
  preferredLanguage: string | null | undefined,
): T[] {
  const preferred = canonicalLang(preferredLanguage);
  if (preferred === LANG_ALL) return [...sources];

  const concreteLanguages = [...new Set(
    sources.map((source) => canonicalLang(source.lang)).filter((lang) => lang !== LANG_ALL),
  )].sort();
  const effective = concreteLanguages.includes(preferred)
    ? preferred
    : concreteLanguages[0] ?? LANG_ALL;

  return sources.filter((source) => {
    const language = canonicalLang(source.lang);
    return language === LANG_ALL || effective === LANG_ALL || language === effective;
  });
}

export function setSourceEnabled(
  disabledIds: readonly string[],
  sourceId: string,
  enabled: boolean,
): string[] {
  const next = new Set(normalizeSourceIds(disabledIds));
  if (enabled) next.delete(sourceId);
  else if (sourceId.trim()) next.add(sourceId);
  return [...next];
}

export function filterEnabledSources<T extends { id: string }>(
  sources: readonly T[],
  disabledIds: readonly string[] | undefined,
): T[] {
  const disabled = new Set(normalizeSourceIds(disabledIds));
  return sources.filter((source) => !disabled.has(source.id));
}


export const SUPPORTED_SOURCE_LANGUAGES = [LANG_ALL, "en", "pt-br"] as const;
export const DEFAULT_ENABLED_SOURCE_LANGUAGES = [LANG_ALL, "en", "pt-br"] as const;
export const DEFAULT_SOURCE_LANGUAGE_ORDER = ["pt-br", "en", LANG_ALL] as const;

export interface GlobalSourceLanguageSettings {
  enabledExtensionLangs: string[];
  extensionLanguageOrder: string[];
}

function normalizeSupportedLanguages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(SUPPORTED_SOURCE_LANGUAGES);
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const lang = canonicalLang(item);
    if (allowed.has(lang)) seen.add(lang);
  }
  return [...seen];
}

/**
 * Normalize the global source-language selector. All is a real, independently
 * enabled multi-language variant; it does not implicitly enable EN or PT-BR.
 */
export function normalizeGlobalSourceLanguageSettings(
  enabledValue: unknown,
  orderValue: unknown,
): GlobalSourceLanguageSettings {
  const requested = normalizeSupportedLanguages(enabledValue);
  const enabled = requested.length > 0
    ? new Set(requested)
    : new Set<string>(DEFAULT_ENABLED_SOURCE_LANGUAGES);
  const requestedOrder = normalizeSupportedLanguages(orderValue);
  const order = [
    ...requestedOrder,
    ...DEFAULT_SOURCE_LANGUAGE_ORDER.filter((lang) => !requestedOrder.includes(lang)),
  ];

  return {
    enabledExtensionLangs: order.filter((lang) => enabled.has(lang)),
    extensionLanguageOrder: order,
  };
}

/** Retain only variants whose exact language is enabled globally. */
export function filterSourcesByGlobalLanguages<T extends { lang: string }>(
  sources: readonly T[],
  enabledLanguages: readonly string[],
): T[] {
  const enabled = new Set(normalizeSupportedLanguages(enabledLanguages));
  return sources.filter((source) => enabled.has(canonicalLang(source.lang)));
}

/** Stable sort by the user's configured global source-language priority. */
export function orderSourcesByGlobalLanguage<T extends { lang: string }>(
  sources: readonly T[],
  languageOrder: readonly string[],
): T[] {
  const ranks = new Map(
    normalizeSupportedLanguages(languageOrder).map((lang, index) => [lang, index]),
  );
  return sources
    .map((source, index) => ({
      source,
      index,
      rank: ranks.get(canonicalLang(source.lang)) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ source }) => source);
}
