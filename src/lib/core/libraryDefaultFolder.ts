/**
 * Resolves the folder to open when the user enters the Library route.
 * A deleted or stale favorite must never leave the Library on an invalid tab.
 */
export function resolveDefaultLibraryTab(
  defaultFolderId: string | null | undefined,
  folderIds: readonly string[],
): string | null {
  return defaultFolderId && folderIds.includes(defaultFolderId) ? defaultFolderId : null;
}
