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
