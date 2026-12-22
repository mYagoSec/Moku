/** Bounded, forward-biased page buffer for continuous Long Strip reading. */
export const STRIP_LOAD_BEHIND = 4;
export const STRIP_LOAD_AHEAD = 8;
export const STRIP_UNLOAD_BEHIND = 10;
export const STRIP_UNLOAD_AHEAD = 12;

export interface StripLoadWindow {
  loadStart: number;
  loadEnd: number;
  unloadStart: number;
  unloadEnd: number;
}

/** Keep a slightly larger decode buffer ahead without ever loading whole chapters. */
export function getStripLoadWindow(center: number, totalPages: number): StripLoadWindow {
  const total = Number.isSafeInteger(totalPages) && totalPages > 0 ? totalPages : 0;
  if (total === 0) {
    return { loadStart: 0, loadEnd: -1, unloadStart: 0, unloadEnd: -1 };
  }
  const index = Number.isSafeInteger(center) ? Math.max(0, Math.min(total - 1, center)) : 0;
  return {
    loadStart: Math.max(0, index - STRIP_LOAD_BEHIND),
    loadEnd: Math.min(total - 1, index + STRIP_LOAD_AHEAD),
    unloadStart: Math.max(0, index - STRIP_UNLOAD_BEHIND),
    unloadEnd: Math.min(total - 1, index + STRIP_UNLOAD_AHEAD),
  };
}

/** Prioritize the current page and forward buffer; keep nearby backward pages lower priority. */
export function stripPageLoadPriority(index: number, center: number): number {
  if (!Number.isSafeInteger(index) || !Number.isSafeInteger(center)) return 0;
  const distance = index - center;
  return distance >= 0 ? Math.max(0, 16 - distance) : Math.max(0, 4 + distance);
}
