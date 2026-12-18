import type { Extension } from "#lib/server-adapters/types.ts";
import type { ExtensionHealthRecord } from "#lib/types/settings.ts";

export type ExtensionHealthState = "disabled" | "unchecked" | "operational" | "issue";
export type ExtensionHealthFilter = "all" | "issues" | "unchecked" | "operational" | "disabled";

export interface ExtensionHealthSummary {
  total: number;
  enabled: number;
  checked: number;
  operational: number;
  issues: number;
  unchecked: number;
  disabled: number;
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
