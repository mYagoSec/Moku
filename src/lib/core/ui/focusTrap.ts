const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Return the next focusable index in a modal, wrapping at the end. */
export function nextFocusTrapIndex(
  currentIndex: number,
  itemCount: number,
  backwards: boolean,
): number {
  if (itemCount <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= itemCount) return backwards ? itemCount - 1 : 0;
  if (backwards) return currentIndex === 0 ? itemCount - 1 : currentIndex - 1;
  return currentIndex === itemCount - 1 ? 0 : currentIndex + 1;
}

/** Svelte action that contains keyboard/programmatic focus and restores the opener. */
export function focusTrap(node: HTMLElement) {
  const previousFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
    ? document.activeElement
    : null;

  function focusableElements(): HTMLElement[] {
    return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) =>
      element.tabIndex >= 0 &&
      !element.closest("[inert], [aria-hidden='true']") &&
      element.getClientRects().length > 0,
    );
  }

  function focusFirst(): void {
    const first = focusableElements()[0];
    if (first) first.focus();
    else node.focus();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Tab") return;
    const elements = focusableElements();
    if (elements.length === 0) {
      event.preventDefault();
      node.focus();
      return;
    }

    const currentIndex = elements.indexOf(document.activeElement as HTMLElement);
    const atBoundary = currentIndex < 0 ||
      (event.shiftKey ? currentIndex === 0 : currentIndex === elements.length - 1);
    if (!atBoundary) return;

    event.preventDefault();
    const nextIndex = nextFocusTrapIndex(currentIndex, elements.length, event.shiftKey);
    elements[nextIndex]?.focus();
  }

  function onFocusIn(event: FocusEvent): void {
    if (node.contains(event.target as Node)) return;
    focusFirst();
  }

  node.addEventListener("keydown", onKeyDown);
  document.addEventListener("focusin", onFocusIn, true);
  const frame = requestAnimationFrame(focusFirst);

  return {
    destroy() {
      cancelAnimationFrame(frame);
      node.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn, true);
      if (previousFocus?.isConnected) {
        requestAnimationFrame(() => {
          if (previousFocus.isConnected) previousFocus.focus();
        });
      }
    },
  };
}
