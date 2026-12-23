import type { Extension } from "#lib/server-adapters/types.ts";
import { orderSourcesByGlobalLanguage } from "#lib/components/browse/lib/sourceParticipation.ts";

export function baseName(name: string): string {
  return name.replace(/\s*\([A-Z0-9-]{2,10}\)\s*$/, "").trim();
}

export interface ExtensionGroup {
  key: string;
  base: string;
  primary: Extension;
  variants: Extension[];
}

export function groupExtensions(
  extensions: Extension[],
  languageOrder: readonly string[],
): ExtensionGroup[] {
  // Catalogue discovery must expose every variant, independent of global search settings.
  const visible = orderSourcesByGlobalLanguage(extensions, languageOrder);
  const map = new Map<string, Extension[]>();
  for (const ext of visible) {
    const key = `${ext.repositoryId}::${ext.contentType}::${baseName(ext.name)}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(ext);
  }
  return Array.from(map.entries()).map(([key, all]) => ({
    key,
    base: baseName(all[0].name),
    primary: all[0],
    variants: all.slice(1),
  }));
}
