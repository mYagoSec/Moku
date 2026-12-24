/** Prefer the segment physically under the pointer at release over a stale hover update. */
export function resolveSeekReleaseSlot(releasedSlot: number | null, hoveredSlot: number | null): number | null {
  return releasedSlot ?? hoveredSlot;
}

/** Prevent a pointer seek's native click from committing the same seek twice. */
export class SeekActivationGuard {
  private activePointerId: number | null = null;
  private clickPending = false;

  beginPointer(pointerId: number): void {
    this.activePointerId = pointerId;
    this.clickPending = true;
  }

  finishPointer(pointerId: number, expectClick = true): boolean {
    if (this.activePointerId !== pointerId) return false;
    this.activePointerId = null;
    // pointercancel does not generate the native click that a completed press does.
    // Clear the guard so it cannot swallow the next independent user click.
    if (!expectClick) this.clickPending = false;
    return true;
  }

  consumeClick(): boolean {
    if (!this.clickPending) return false;
    this.clickPending = false;
    return true;
  }

  clearClickPending(): void {
    this.clickPending = false;
  }

  reset(): void {
    this.activePointerId = null;
    this.clickPending = false;
  }
}


/** A pointer seek is valid only for the exact chapter/layout snapshot it began on. */
export function canCommitSeek(
  startedContext: string | null,
  currentContext: string,
  loading: boolean,
): boolean {
  return !loading && startedContext !== null && startedContext === currentContext;
}

/** Consume the native click generated after pointer-up, regardless of its eventual DOM target. */
export function consumePointerGeneratedClick(guard: SeekActivationGuard, clickDetail: number, pointerType = ""): boolean {
  const isPointerClick = clickDetail > 0 || pointerType === "mouse" ||
    pointerType === "touch" || pointerType === "pen";
  return isPointerClick && guard.consumeClick();
}

/** Consume only the click produced within the progress controls; unrelated clicks clear stale state. */
export function consumeSeekRootClick(
  guard: SeekActivationGuard,
  withinSeekRoot: boolean,
  clickDetail: number,
  pointerType = "",
): boolean {
  if (!withinSeekRoot) {
    guard.clearClickPending();
    return false;
  }
  return consumePointerGeneratedClick(guard, clickDetail, pointerType);
}

/** Convert a visible progress-bar slot to a physical page number. */
export function resolveSeekSlotTarget(
  style: string,
  slot: number,
  pageGroups: readonly (readonly number[])[],
): number | null {
  if (!Number.isInteger(slot) || slot < 1) return null;
  if (style !== "double") return slot;
  const page = pageGroups[slot - 1]?.[0];
  return Number.isInteger(page) && page > 0 ? page : null;
}


/** Resolve a Long Strip page only inside the exact chapter currently under the read line. */
export function resolveStripSeekIndex(
  page: number,
  activeChapterId: string,
  chunks: readonly { chapterId: string; urls: readonly string[] }[],
): number | null {
  if (!Number.isInteger(page) || page < 1 || !activeChapterId) return null;

  let offset = 0;
  for (const chunk of chunks) {
    if (chunk.chapterId === activeChapterId) {
      return page <= chunk.urls.length ? offset + page - 1 : null;
    }
    offset += chunk.urls.length;
  }
  return null;
}


export interface ReaderSeekGesture {
  input: "pointer" | "keyboard";
  pointerType: "mouse" | "touch" | "pen" | "keyboard" | "unknown";
  commit: boolean;
  startSlot: number | null;
  releaseSlot: number | null;
  hoveredSlot: number | null;
  contextValid: boolean;
  loading: boolean;
}
