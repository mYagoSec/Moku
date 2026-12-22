import type { Manga } from "#lib/types/index.ts";

function timestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Sort by the last successful chapter-list sync, not the source's upload date. */
export function compareLatestFetched(a: Pick<Manga, "chaptersLastFetchedAt">, b: Pick<Manga, "chaptersLastFetchedAt">): number {
  return timestamp(b.chaptersLastFetchedAt) - timestamp(a.chaptersLastFetchedAt);
}
