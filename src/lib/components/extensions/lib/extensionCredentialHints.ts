import type { SourcePreference } from "#lib/server-adapters/types.ts";

export interface SourcePreferenceSecurityHint {
  isCredential: boolean;
  isSensitive: boolean;
  masksValue: boolean;
  explicitlyRequired: boolean;
  optional: boolean;
  isConfigured: boolean;
  mayNeedConfiguration: boolean;
}

export interface ExtensionSetupAssessment {
  credentialCount: number;
  sensitiveCount: number;
  missingExplicitlyRequiredCount: number;
  likelyNeedsSetupCount: number;
  explicitlyRequired: boolean;
  mayNeedSetup: boolean;
}

function normalizePreferenceText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const SECRET_FIELD = /\b(password|passwd|passphrase|api key|client secret|access token|refresh token|token|secret|cookie|authorization|bearer|private key|senha|chave de api|segredo)\b/;
const CREDENTIAL_FIELD = /\b(username|user name|user id|email|e mail|account|login|sign in|authentication|auth|credentials|password|passwd|passphrase|api key|client secret|access token|refresh token|token|secret|cookie|authorization|senha|usuario|nome de usuario|conta|entrar|autenticacao|credencial)\b/;
const EXPLICIT_REQUIRED = /\b(required|mandatory|must|need to|needs to|necessary|please enter|please provide|enter your|provide your|obrigatorio|obrigatoria|necessario|necessaria|deve informar|precisa informar|preencha|informe)\b/;
const OPTIONAL_FIELD = /\b(optional|optionally|not required|not mandatory|leave blank|can be blank|opcional|opcionalmente|nao obrigatorio|nao obrigatoria|pode ficar vazio|deixe em branco)\b/;

/** Heuristic only: the sandbox preference contract does not expose required/sensitive metadata. */
export function assessSourcePreference(preference: SourcePreference): SourcePreferenceSecurityHint {
  const text = normalizePreferenceText([preference.key, preference.title, preference.summary].join(" "));
  const optional = OPTIONAL_FIELD.test(text);
  const isSensitive = SECRET_FIELD.test(text);
  const isCredential = isSensitive || CREDENTIAL_FIELD.test(text);
  const explicitlyRequired = isCredential && !optional && EXPLICIT_REQUIRED.test(text);
  const currentValue = (preference.currentValue ?? "").trim();
  const defaultValue = (preference.defaultValue ?? "").trim();
  const isConfigured = currentValue.length > 0 && (defaultValue.length === 0 || currentValue !== defaultValue);
  const blankSecret = isSensitive && preference.type === "EDIT_TEXT" && !isConfigured;
  const mayNeedConfiguration = isCredential && !optional && !isConfigured && (explicitlyRequired || blankSecret);

  return {
    isCredential,
    isSensitive,
    masksValue: isSensitive && preference.type === "EDIT_TEXT",
    explicitlyRequired,
    optional,
    isConfigured,
    mayNeedConfiguration,
  };
}

export function assessExtensionPreferences(
  preferences: readonly SourcePreference[],
): ExtensionSetupAssessment {
  let credentialCount = 0;
  let sensitiveCount = 0;
  let missingExplicitlyRequiredCount = 0;
  let likelyNeedsSetupCount = 0;

  for (const preference of preferences) {
    const hint = assessSourcePreference(preference);
    if (hint.isCredential) credentialCount++;
    if (hint.isSensitive) sensitiveCount++;
    if (hint.explicitlyRequired && !hint.isConfigured) missingExplicitlyRequiredCount++;
    if (hint.mayNeedConfiguration) likelyNeedsSetupCount++;
  }

  return {
    credentialCount,
    sensitiveCount,
    missingExplicitlyRequiredCount,
    likelyNeedsSetupCount,
    explicitlyRequired: missingExplicitlyRequiredCount > 0,
    mayNeedSetup: likelyNeedsSetupCount > 0,
  };
}
