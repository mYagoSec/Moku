import { test } from "node:test";
import assert from "node:assert/strict";
import type { Extension } from "#lib/server-adapters/types.ts";
import type { ExtensionHealthRecord } from "#lib/types/settings.ts";
import { filterExtensionsByHealth, pruneExtensionHealthRecords, summarizeExtensionHealth } from "#lib/components/extensions/lib/extensionHealth.ts";

function extension(id: string, enabled = true): Extension {
  return {
    id, repositoryId: "repo", packageName: `org.example.${id}`, name: id, displayName: id,
    version: "1.0.0", contentType: "MANGA", lang: "en", iconUrl: null, isNsfw: false,
    supportsLatest: false, apkUrl: null, jarUrl: null, jarPath: null, installed: true, enabled,
    discoveredAt: "2026-12-18T00:00:00Z", installedAt: "2026-12-18T00:00:00Z",
    installedVersion: "1.0.0", needsUpdate: false,
  };
}

const records: Record<string, ExtensionHealthRecord> = {
  healthy: { checkedAt: 100, status: "ok", resultCount: 4 },
  blocked: { checkedAt: 200, status: "error", errorCode: "SOURCE_CLOUDFLARE", message: "Behind Cloudflare" },
};

test("summarizes enabled, disabled, unchecked, healthy and failed sources separately", () => {
  const summary = summarizeExtensionHealth([
    extension("healthy"), extension("blocked"), extension("unchecked"), extension("disabled", false),
  ], records);
  assert.deepEqual(summary, {
    total: 4, enabled: 3, checked: 2, operational: 1, issues: 1, unchecked: 1, disabled: 1,
  });
});

test("filters the installed source list by health state without mixing disabled sources into unchecked", () => {
  const sources = [extension("healthy"), extension("blocked"), extension("unchecked"), extension("disabled", false)];
  assert.deepEqual(filterExtensionsByHealth(sources, records, "issues").map(item => item.id), ["blocked"]);
  assert.deepEqual(filterExtensionsByHealth(sources, records, "unchecked").map(item => item.id), ["unchecked"]);
  assert.deepEqual(filterExtensionsByHealth(sources, records, "operational").map(item => item.id), ["healthy"]);
  assert.deepEqual(filterExtensionsByHealth(sources, records, "disabled").map(item => item.id), ["disabled"]);
  assert.deepEqual(filterExtensionsByHealth(sources, records, "all").map(item => item.id), sources.map(item => item.id));
});

test("prunes records for removed extensions and rejects malformed persisted records", () => {
  const saved = {
    ...records,
    removed: { checkedAt: 300, status: "ok" },
    malformed: { checkedAt: "yesterday", status: "ok" },
    unknownStatus: { checkedAt: 400, status: "maybe" },
  } as unknown as Record<string, ExtensionHealthRecord>;
  assert.deepEqual(
    Object.keys(pruneExtensionHealthRecords(saved, [extension("healthy"), extension("blocked", false)])),
    ["healthy", "blocked"],
  );
});

test("an installed disabled source is never classified as a health issue", () => {
  assert.deepEqual(filterExtensionsByHealth([extension("disabled", false)], records, "issues"), []);
});
