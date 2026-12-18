export interface SourceResultIdentity {
  extensionId?: string | null;
  sourceEntryId?: string | null;
}

export interface ResolvedSourceIdentity {
  id: string;
  extensionId: string | null;
  externalId: string;
}

export interface QuickAddFolder {
  id: string;
  name: string;
  kind: string;
  parentFolderId: string | null;
  sortOrder: number;
  contentTypes: string[];
}

export function sourceResultKey(result: SourceResultIdentity): string | null {
  const extensionId = result.extensionId?.trim();
  const sourceEntryId = result.sourceEntryId?.trim();
  if (!extensionId || !sourceEntryId) return null;
  return JSON.stringify([extensionId, sourceEntryId]);
}

export function matchesResolvedSourceIdentity(
  expected: SourceResultIdentity,
  resolved: ResolvedSourceIdentity | null | undefined,
): boolean {
  const key = sourceResultKey(expected);
  return !!key
    && !!resolved?.id?.trim()
    && resolved.extensionId === expected.extensionId
    && resolved.externalId === expected.sourceEntryId;
}

export function compatibleQuickAddFolders<T extends QuickAddFolder>(
  folders: readonly T[],
  contentType?: string | null,
): T[] {
  return folders
    .filter((folder) => folder.kind === "custom"
      && (!contentType || folder.contentTypes.length === 0 || folder.contentTypes.includes(contentType)))
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export function quickAddFolderPath(
  folder: QuickAddFolder,
  folders: readonly QuickAddFolder[],
): string {
  const byId = new Map(folders.map((item) => [item.id, item]));
  const names = [folder.name];
  const seen = new Set([folder.id]);
  let parentId = folder.parentFolderId;

  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    names.push(parent.name);
    parentId = parent.parentFolderId;
  }

  return names.reverse().join(" / ");
}
