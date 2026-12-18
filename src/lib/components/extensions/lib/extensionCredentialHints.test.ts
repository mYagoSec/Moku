import { test } from "node:test";
import assert from "node:assert/strict";
import type { SourcePreference } from "#lib/server-adapters/types.ts";
import {
  assessExtensionPreferences,
  assessSourcePreference,
} from "#lib/components/extensions/lib/extensionCredentialHints.ts";

function preference(overrides: Partial<SourcePreference> = {}): SourcePreference {
  return {
    key: "site_option",
    title: "Site option",
    summary: "",
    type: "EDIT_TEXT",
    entries: [],
    entryValues: [],
    currentValue: "",
    defaultValue: "",
    ...overrides,
  };
}

test("detects common secret fields and never needs the field value to classify them", () => {
  for (const key of ["password", "api_key", "access-token", "cookie", "client_secret", "senha"]) {
    const result = assessSourcePreference(preference({ key }));
    assert.equal(result.isSensitive, true, key);
    assert.equal(result.masksValue, true, key);
    assert.equal(result.mayNeedConfiguration, true, key);
  }
});

test("recognizes account identifiers as credentials without treating them as secret inputs", () => {
  const result = assessSourcePreference(preference({
    key: "username",
    title: "Account username",
  }));
  assert.equal(result.isCredential, true);
  assert.equal(result.isSensitive, false);
  assert.equal(result.masksValue, false);
  assert.equal(result.mayNeedConfiguration, false);
});

test("uses explicit required wording to identify a missing credential", () => {
  const result = assessSourcePreference(preference({
    key: "login_token",
    title: "API token",
    summary: "Required: enter your token to authenticate.",
  }));
  assert.equal(result.explicitlyRequired, true);
  assert.equal(result.mayNeedConfiguration, true);
});

test("does not flag optional credentials as required configuration", () => {
  const result = assessSourcePreference(preference({
    key: "api_key",
    title: "API key",
    summary: "Optional. Leave blank to use public access.",
  }));
  assert.equal(result.optional, true);
  assert.equal(result.mayNeedConfiguration, false);
});

test("does not flag configured secret fields or non-credential options", () => {
  const configured = assessSourcePreference(preference({
    key: "password",
    currentValue: "already-set",
  }));
  assert.equal(configured.isConfigured, true);
  assert.equal(configured.mayNeedConfiguration, false);

  const normal = assessSourcePreference(preference({
    key: "page_size",
    title: "Page size",
    summary: "Number of items to show.",
  }));
  assert.equal(normal.isCredential, false);
  assert.equal(normal.mayNeedConfiguration, false);
});

test("does not treat a default non-empty credential value as user configuration", () => {
  const result = assessSourcePreference(preference({
    key: "api_token",
    currentValue: "placeholder",
    defaultValue: "placeholder",
  }));
  assert.equal(result.isConfigured, false);
  assert.equal(result.mayNeedConfiguration, true);
});

test("summarizes only likely setup signals, not verified authentication", () => {
  const summary = assessExtensionPreferences([
    preference({ key: "password" }),
    preference({ key: "username" }),
    preference({ key: "api_key", summary: "Optional." }),
  ]);
  assert.equal(summary.credentialCount, 3);
  assert.equal(summary.sensitiveCount, 2);
  assert.equal(summary.likelyNeedsSetupCount, 1);
  assert.equal(summary.mayNeedSetup, true);
  assert.equal(summary.explicitlyRequired, false);
});

test("recognizes camelCase secret preference keys", () => {
  for (const key of ["apiToken", "clientSecret", "refreshToken"]) {
    const result = assessSourcePreference(preference({ key }));
    assert.equal(result.isSensitive, true, key);
    assert.equal(result.masksValue, true, key);
  }
});

test("keeps a non-empty saved secret out of the edit value but counts it as configured", () => {
  const result = assessSourcePreference(preference({
    key: "apiToken",
    currentValue: "configured-secret",
  }));
  assert.equal(result.masksValue, true);
  assert.equal(result.isConfigured, true);
  assert.equal(result.mayNeedConfiguration, false);
});
