import type { Extension } from "#lib/server-adapters/types.ts";
import { canonicalLang } from "#lib/core/lang.ts";
import type { ExtensionHealthRecord } from "#lib/types/settings.ts";

export type ExtensionHealthState = "disabled" | "unchecked" | "operational" | "issue";
export type ExtensionHealthFilter = "all" | "issues" | "unchecked" | "operational" | "disabled";

export interface ExtensionHealthReportEntry {
  id: string;
  packageName: string;
  name: string;
  version: string;
  language: string;
  contentType: string;
  enabled: boolean;
  state: ExtensionHealthState;
  linkedWorks: number;
  checkedAt: number | null;
  resultCount: number | null;
  errorCode: string | null;
  message: string | null;
}

export interface ExtensionHealthReport {
  schemaVersion: 1;
  generatedAt: string;
  summary: ExtensionHealthSummary;
  extensions: ExtensionHealthReportEntry[];
}

export interface ExtensionHealthSummary {
  total: number;
  enabled: number;
  checked: number;
  operational: number;
  issues: number;
  unchecked: number;
  disabled: number;
}

const HEALTH_LANGUAGES = new Set(["all", "en", "pt-br"]);

export function isHealthCheckLanguage(raw: string | null | undefined): boolean {
  return !!raw?.trim() && HEALTH_LANGUAGES.has(canonicalLang(raw));
}

/** Health checks are limited to installed manga/novel sources in the supported languages. */
export function filterHealthEligibleExtensions(extensions: readonly Extension[]): Extension[] {
  return extensions.filter((extension) =>
    extension.installed && extension.contentType !== "ANIME" && isHealthCheckLanguage(extension.lang)
  );
}

export function extensionHealthState(
  extension: Extension,
  records: Record<string, ExtensionHealthRecord>,
): ExtensionHealthState {
  if (!extension.enabled) return "disabled";
  const record = records[extension.id];
  if (!record) return "unchecked";
  return record.status === "ok" ? "operational" : "issue";
}

export function summarizeExtensionHealth(
  extensions: readonly Extension[],
  records: Record<string, ExtensionHealthRecord>,
): ExtensionHealthSummary {
  let enabled = 0;
  let operational = 0;
  let issues = 0;
  let unchecked = 0;
  let disabled = 0;

  for (const extension of extensions) {
    if (!extension.installed) continue;
    const state = extensionHealthState(extension, records);
    if (state === "disabled") disabled += 1;
    else {
      enabled += 1;
      if (state === "operational") operational += 1;
      else if (state === "issue") issues += 1;
      else unchecked += 1;
    }
  }

  return { total: enabled + disabled, enabled, checked: operational + issues, operational, issues, unchecked, disabled };
}

export function filterExtensionsByHealth(
  extensions: readonly Extension[],
  records: Record<string, ExtensionHealthRecord>,
  filter: ExtensionHealthFilter,
): Extension[] {
  return extensions.filter((extension) => {
    if (!extension.installed) return false;
    const state = extensionHealthState(extension, records);
    switch (filter) {
      case "issues": return state === "issue";
      case "unchecked": return state === "unchecked";
      case "operational": return state === "operational";
      case "disabled": return state === "disabled";
      default: return true;
    }
  });
}

/** Create a shareable, deterministic JSON diagnostic snapshot for installed extensions. */
export function buildExtensionHealthReport(
  extensions: readonly Extension[],
  records: Record<string, ExtensionHealthRecord>,
  libraryCounts: Record<string, number>,
  generatedAt = new Date(),
): ExtensionHealthReport {
  const installed = extensions.filter(extension => extension.installed);
  return {
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    summary: summarizeExtensionHealth(installed, records),
    extensions: installed.map(extension => {
      const record = records[extension.id];
      return {
        id: extension.id,
        packageName: extension.packageName,
        name: extension.displayName || extension.name,
        version: extension.version,
        language: extension.lang,
        contentType: extension.contentType,
        enabled: extension.enabled,
        state: extensionHealthState(extension, records),
        linkedWorks: Math.max(0, Math.trunc(libraryCounts[extension.packageName] ?? 0)),
        checkedAt: record?.checkedAt ?? null,
        resultCount: record?.resultCount ?? null,
        errorCode: record?.errorCode ?? null,
        message: record?.message ?? null,
      };
    }),
  };
}

function isHealthRecord(value: unknown): value is ExtensionHealthRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return Number.isFinite(record.checkedAt) && (record.status === "ok" || record.status === "error");
}

/** Discard persisted check records for extensions that are no longer installed. */
export function pruneExtensionHealthRecords(
  records: Record<string, ExtensionHealthRecord>,
  extensions: readonly Extension[],
): Record<string, ExtensionHealthRecord> {
  const installedIds = new Set(extensions.filter((extension) => extension.installed).map((extension) => extension.id));
  return Object.fromEntries(
    Object.entries(records).filter(([id, record]) => installedIds.has(id) && isHealthRecord(record)),
  );
}
