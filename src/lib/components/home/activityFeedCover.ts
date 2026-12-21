/**
 * Prefer the user's explicit cover override, then the current library cover,
 * and only fall back to the historical session URL when the title is not loaded.
 */
export function resolveActivityFeedCover(
  sessionCover: string | null | undefined,
  currentLibraryCover: string | null | undefined,
  coverOverride: string | null | undefined,
): string {
  for (const candidate of [coverOverride, currentLibraryCover, sessionCover]) {
    if (typeof candidate === "string" && candidate.trim().length > 0) return candidate;
  }
  return "";
}
