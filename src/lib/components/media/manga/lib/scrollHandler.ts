export const READ_LINE_PCT = 0.50;

/** Scroll delta that places a fractional point in a page on the reader's progress line. */
export function readLineAlignmentDelta(
  pageTop: number,
  pageHeight: number,
  readLineY: number,
  pageOffset = 0.5,
): number {
  if (![pageTop, pageHeight, readLineY, pageOffset].every(Number.isFinite) || pageHeight <= 0) return 0;
  const offset = Math.min(1, Math.max(0, pageOffset));
  return pageTop + pageHeight * offset - readLineY;
}

/** Keep the chosen page point under the same line used to track the current Long Strip page. */
export function alignElementToReadLine(
  container: HTMLElement,
  element: HTMLElement,
  pageOffset = 0.5,
): void {
  const page = element.getBoundingClientRect();
  const viewport = container.getBoundingClientRect();
  const readLineY = viewport.top + container.clientHeight * READ_LINE_PCT;
  container.scrollTop += readLineAlignmentDelta(page.top, page.height, readLineY, pageOffset);
}

const TAKEOVER = ["wheel", "pointerdown", "touchstart", "keydown"] as const;

// Pages grow as their images load, so a restored position is re-applied until the reader scrolls themselves.
export function holdPosition(container: HTMLElement, apply: () => void, ms = 4_000): () => void {
  const onLoad = () => apply();
  const stop = () => {
    clearTimeout(timer);
    container.removeEventListener("load", onLoad, true);
    for (const type of TAKEOVER) window.removeEventListener(type, stop, true);
  };
  const timer = setTimeout(stop, ms);
  container.addEventListener("load", onLoad, true);
  for (const type of TAKEOVER) window.addEventListener(type, stop, { capture: true, passive: true });
  requestAnimationFrame(apply);
  return stop;
}
