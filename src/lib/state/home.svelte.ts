import { settingsState, updateSettings } from "#lib/state/settings.svelte.ts";
import { DEFAULT_HOME_HIGHLIGHTS_SETTINGS, normalizeHomeHighlightsSettings } from "#lib/core/homeHighlights.ts";

export const homeState = $state({
  // Stable for the lifetime of this app session; prevents random highlights from
  // reshuffling whenever an unrelated reactive dependency changes.
  randomSeed: Math.floor(Math.random() * 0x7fffffff),
});

export function homeHighlightsSettings() {
  return normalizeHomeHighlightsSettings(settingsState.settings.homeHighlights);
}

export function updateHomeHighlights(patch: Partial<ReturnType<typeof homeHighlightsSettings>>) {
  const current = homeHighlightsSettings();
  updateSettings({
    homeHighlights: normalizeHomeHighlightsSettings({ ...current, ...patch }),
  });
}

export function pinHomeHighlight(mediaId: string): boolean {
  const current = homeHighlightsSettings();
  if (!mediaId || current.pinnedMediaIds.includes(mediaId)) return true;
  if (current.pinnedMediaIds.length >= 5) return false;
  updateHomeHighlights({ pinnedMediaIds: [...current.pinnedMediaIds, mediaId] });
  return true;
}

export function unpinHomeHighlight(mediaId: string) {
  const current = homeHighlightsSettings();
  updateHomeHighlights({ pinnedMediaIds: current.pinnedMediaIds.filter((id) => id !== mediaId) });
}

export function clearHistory() {
  // History is server-owned; this action does not mutate Home highlight preferences.
}
