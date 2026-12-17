import type { DuplicatePair, DuplicateMediaSummary } from "#lib/server-adapters/types.ts";

export interface DuplicateGroup {
  id: string;
  entries: DuplicateMediaSummary[];
  pairs: DuplicatePair[];
}

export function groupDuplicatePairs(pairs: DuplicatePair[]): DuplicateGroup[] {
  if (!pairs.length) return [];

  const parent = new Map<string, string>();
  const media = new Map<string, DuplicateMediaSummary>();

  function find(id: string): string {
    const current = parent.get(id);
    if (current == null) {
      parent.set(id, id);
      return id;
    }
    if (current === id) return id;
    const root = find(current);
    parent.set(id, root);
    return root;
  }

  function join(a: string, b: string): void {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootB, rootA);
  }

  for (const pair of pairs) {
    if (pair.a.id === pair.b.id) continue;
    media.set(pair.a.id, pair.a);
    media.set(pair.b.id, pair.b);
    join(pair.a.id, pair.b.id);
  }

  const groups = new Map<string, DuplicateGroup>();
  for (const pair of pairs) {
    if (pair.a.id === pair.b.id) continue;
    const root = find(pair.a.id);
    let group = groups.get(root);
    if (!group) {
      group = { id: root, entries: [], pairs: [] };
      groups.set(root, group);
    }
    group.pairs.push(pair);
  }

  for (const group of groups.values()) {
    const ids = new Set(group.pairs.flatMap(pair => [pair.a.id, pair.b.id]));
    group.entries = [...ids]
      .map(id => media.get(id))
      .filter((entry): entry is DuplicateMediaSummary => !!entry)
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  return [...groups.values()].sort((a, b) => {
    const aCertain = a.pairs.filter(pair => pair.certain).length;
    const bCertain = b.pairs.filter(pair => pair.certain).length;
    return bCertain - aCertain || b.pairs.length - a.pairs.length ||
      (a.entries[0]?.title ?? "").localeCompare(b.entries[0]?.title ?? "");
  });
}

export function hasLibraryCover(input: {
  thumbnailUrl?: string | null;
  metadataCoverUrl?: string | null;
  overrideUrl?: string | null;
}): boolean {
  return [input.overrideUrl, input.thumbnailUrl, input.metadataCoverUrl]
    .some(value => typeof value === "string" && value.trim().length > 0);
}
