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
