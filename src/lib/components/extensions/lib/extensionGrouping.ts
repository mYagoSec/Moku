import type { Extension } from "#lib/server-adapters/types.ts";
import {
  filterSourcesByGlobalLanguages,
  orderSourcesByGlobalLanguage,
} from "#lib/components/browse/lib/sourceParticipation.ts";

export function baseName(name: string): string {
  return name.replace(/\s*\([A-Z0-9-]{2,10}\)\s*$/, "").trim();
}

export interface ExtensionGroup {
  base: string;
  primary: Extension;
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
