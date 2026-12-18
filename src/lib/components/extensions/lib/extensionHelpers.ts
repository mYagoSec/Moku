import type { Extension } from "#lib/server-adapters/types.ts";
import type { ContentTypeFilter } from "#lib/types/settings.ts";
import { t, type MessageKey } from "#lib/i18n/index.svelte.ts";

export type Filter = "installed" | "available" | "updates" | "all";
export type Panel  = null | "apk" | "repos";
export type { ContentTypeFilter } from "#lib/types/settings.ts";

export function matchesFilter(ext: Extension, filter: Filter): boolean {
  if (filter === "installed") return ext.installed;
  if (filter === "available") return !ext.installed;
  if (filter === "updates")   return ext.needsUpdate ?? false;
  return true;
}

export { baseName, groupExtensions } from "./extensionGrouping.ts";

export function validateUrl(url: string, ext?: string): string | null {
  if (!url.startsWith("http://") && !url.startsWith("https://"))
    return t("extensions.validation.urlScheme");
  if (ext && !url.endsWith(ext))
    return t("extensions.validation.urlFileType", { ext });
  return null;
}

export const FILTERS: { id: Filter; label: MessageKey }[] = [
  { id: "installed", label: "extensions.filters.installed" },
  { id: "available", label: "extensions.filters.available" },
  { id: "updates",   label: "extensions.filters.updates"   },
  { id: "all",       label: "common.all"                 },
];

export const CONTENT_TYPES: { id: ContentTypeFilter; label: MessageKey }[] = [
  { id: "all",    label: "nav.contentAll"    },
  { id: "MANGA",  label: "nav.contentManga"  },
  { id: "NOVEL",  label: "nav.contentNovels" },
  { id: "ANIME",  label: "nav.contentAnime"  },
];