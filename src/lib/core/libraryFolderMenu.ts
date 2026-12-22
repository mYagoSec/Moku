/** Put the active folder first, retaining the user's saved order for every other folder. */
export function orderLibraryContextFolders<T extends { id: string }>(
  folders: readonly T[],
  currentFolderId: string | null | undefined,
): T[] {
  if (!currentFolderId) return [...folders];
  const current = folders.find(folder => folder.id === currentFolderId);
  if (!current) return [...folders];
  return [current, ...folders.filter(folder => folder.id !== currentFolderId)];
}
