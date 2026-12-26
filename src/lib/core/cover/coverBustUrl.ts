/**
 * Adds a media-scoped cache token without discarding existing image query parameters.
 * Kept pure so both <img> and CSS-backed Home covers use identical cache keys.
 */
export function withCoverBust(url: string, mediaId: string | null | undefined, token: number): string {
  if (!url || !mediaId) return url;

  const hashIndex = url.indexOf("#");
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url;
  const queryIndex = withoutHash.indexOf("?");
  const base = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : "";
  const params = new URLSearchParams(query);
  params.set("id", mediaId);
  if (token > 0) params.set("v", String(token));

  return `${base}?${params.toString()}${hash}`;
}