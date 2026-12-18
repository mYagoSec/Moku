import type { Extension } from "#lib/server-adapters/types.ts";
import type { ContentTypeFilter } from "#lib/types/settings.ts";
import { filterSourcesByGlobalLanguages, orderSourcesByGlobalLanguage } from "#lib/components/browse/lib/sourceParticipation.ts";
import { t, type MessageKey } from "#lib/i18n/index.svelte.ts";

export type Filter = "installed" | "available" | "updates" | "all";
export type Panel  = null | "apk" | "repos";
export type { ContentTypeFilter } from "#lib/types/settings.ts";

export function baseName(name: string): string {
  return name.replace(/\s*\([A-Z0-9-]{2,10}\)\s*$/, "").trim();
}

export function matchesFilter(ext: Extension, filter: Filter): boolean {
  if (filter === "installed") return ext.installed;
  if (filter === "available") return !ext.installed;
  if (filter === "updates")   return ext.needsUpdate ?? false;
  return true;
}

export interface ExtensionGroup {
  base:     string;
  primary:  Extension;
  variants: Extension[];
}

export function groupExtensions(
  extensions: Extension[],
  enabledLanguages: readonly string[],
  languageOrder: readonly string[],
): ExtensionGroup[] {
  const visible = orderSourcesByGlobalLanguage(
    filterSourcesByGlobalLanguages(extensions, enabledLanguages),
    languageOrder,
  );
  const map = new Map<string, Extension[]>();
  for (const ext of visible) {
    const key = `${ext.contentType}::${baseName(ext.name)}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(ext);
  }
  return Array.from(map.values()).map((all) => ({
    base: baseName(all[0].name),
    primary: all[0],
    variants: all.slice(1),
  }));
}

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