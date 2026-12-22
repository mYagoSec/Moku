/**
 * Build contiguous physical-page groups for the reader's double-page layout.
 * Every returned page number is guaranteed to exist in the supplied URL list.
 */
export function buildPageGroups(urls: readonly string[], offsetSpreads: boolean): number[][] {
  const pageCount = urls.length;
  if (pageCount === 0) return [];

  const groups: number[][] = [[1]];
  let page = 2;

  if (offsetSpreads && pageCount >= 2) {
    groups.push([2]);
    page = 3;
  }

  while (page <= pageCount) {
    if (page + 1 <= pageCount) groups.push([page, page + 1]);
    else groups.push([page]);
    page += 2;
  }

  return groups;
}
