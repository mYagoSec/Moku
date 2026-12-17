export type TagMode = "AND" | "OR";

export interface TagSearchPlan {
  queryTag: string | null;
  validationTags: string[];
}

/**
 * OR searches each selected tag independently and unions the results.
 * AND searches one tag as a candidate set, then verifies every selected tag.
 * A null query represents a status-only browse.
 */
export function buildTagSearchPlans(tags: string[], mode: TagMode): TagSearchPlan[] {
  const uniqueTags: string[] = [];
  const seenTags = new Set<string>();
  for (const rawTag of tags) {
    const tag = rawTag.trim();
    const key = tag.toLowerCase();
    if (!key || seenTags.has(key)) continue;
    seenTags.add(key);
    uniqueTags.push(tag);
  }

  if (uniqueTags.length === 0) return [{ queryTag: null, validationTags: [] }];

  const queryTags = mode === "OR" ? uniqueTags : [uniqueTags[0]];
  return queryTags.map((queryTag) => ({
    queryTag,
    validationTags: mode === "AND" ? uniqueTags : [queryTag],
  }));
}

/** A native filter is authoritative only for the query it actually applies. */
export function isNativeTagFilterAuthoritative(
  plan: TagSearchPlan,
  matchedCount: number,
  mode: TagMode,
): boolean {
  return plan.queryTag !== null
    && matchedCount > 0
    && (mode === "OR" || plan.validationTags.length === 1);
}

export function matchesTagMode(
  manga: { genre?: string[] },
  tags: string[],
  mode: TagMode,
): boolean {
  if (tags.length === 0) return true;
  const genres = (manga.genre ?? []).map((genre) => genre.toLowerCase());
  if (genres.length === 0) return false;
  const matches = (tag: string) => genres.some((genre) => genre.includes(tag.toLowerCase()));
  return mode === "AND" ? tags.every(matches) : tags.some(matches);
}

/** Treat missing status metadata as UNKNOWN when the user filters by status. */
export function matchesStatus(
  manga: { status?: string | null },
  statuses: string[],
): boolean {
  if (statuses.length === 0) return true;
  return statuses.includes(manga.status ?? "UNKNOWN");
}

/** True when a result needs detail data before it can be accepted or rejected. */
export function needsTagSearchDetails(
  manga: { genre?: string[]; status?: string | null },
  validationTags: string[],
  mode: TagMode,
  validateTags: boolean,
  statuses: string[],
): boolean {
  if (statuses.length > 0 && manga.status && manga.status !== "UNKNOWN" && !matchesStatus(manga, statuses)) return false;
  const genres = manga.genre ?? [];
  if (validateTags && genres.length > 0 && !matchesTagMode(manga, validationTags, mode)) return false;

  const needsGenres = validateTags && genres.length === 0;
  const needsStatus = statuses.length > 0
    && (!manga.status || manga.status === "UNKNOWN")
    && !statuses.includes("UNKNOWN");
  return needsGenres || needsStatus;
}

/** Applies only the constraints whose metadata is currently known. */
export function matchesTagSearchResult(
  manga: { genre?: string[]; status?: string | null },
  validationTags: string[],
  mode: TagMode,
  validateTags: boolean,
  statuses: string[],
): boolean {
  if (!matchesStatus(manga, statuses)) return false;
  if (!validateTags) return true;
  return (manga.genre ?? []).length > 0
    && matchesTagMode(manga, validationTags, mode);
}


/** Every selected genre must be present in the manga's genre metadata. */
export function matchesAllTags(manga: { genre?: string[] }, tags: string[]): boolean {
  const genres = new Set((manga.genre ?? []).map((genre) => genre.trim().toLowerCase()));
  return tags.every((tag) => genres.has(tag.trim().toLowerCase()));
}


export interface FairSourceQueue<T> {
  sourceId: string;
  tasks: readonly T[];
}

/**
 * Selects pending tasks in source round-robin order, preserving each source's
 * internal order. A source cannot consume the whole shared budget before the
 * other sources have had a chance to contribute one task.
 */
export function takeFairSourceTasks<T>(
  queues: readonly FairSourceQueue<T>[],
  limit: number,
): Array<{ sourceId: string; task: T }> {
  const budget = Math.max(0, Math.floor(limit));
  const selected: Array<{ sourceId: string; task: T }> = [];
  if (budget === 0) return selected;

  for (let round = 0; selected.length < budget; round++) {
    let addedInRound = false;
    for (const queue of queues) {
      const task = queue.tasks[round];
      if (task === undefined) continue;
      selected.push({ sourceId: queue.sourceId, task });
      addedInRound = true;
      if (selected.length >= budget) break;
    }
    if (!addedInRound) break;
  }

  return selected;
}
