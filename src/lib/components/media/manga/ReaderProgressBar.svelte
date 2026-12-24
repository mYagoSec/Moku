<script lang="ts">
  import { ArrowLeft, ArrowRight } from "phosphor-svelte";
  import { onDestroy }             from "svelte";
  import type { Chapter }          from "#lib/types/index.ts";
  import { canCommitSeek, consumePointerGeneratedClick, resolveSeekReleaseSlot, SeekActivationGuard, type ReaderSeekGesture } from "#lib/components/media/manga/lib/seekActivation.ts";

  interface Props {
    style:        string;
    loading:      boolean;
    seekContextKey: string;
    rtl:          boolean;
    sliderPage:   number;
    sliderMax:    number;
    lastPage:     number;
    pageGroups?:  number[][];
    adjacent:     { prev: Chapter | null; next: Chapter | null };
    uiVisible:    boolean;
    barPosition:  "top" | "left" | "right";
    onGoPrev:     () => void;
    onGoNext:     () => void;
    onSeek: (slot: number | null, gesture: ReaderSeekGesture) => void;
  }

  const {
    style, loading, seekContextKey, rtl, sliderPage, sliderMax, lastPage,
    pageGroups = [],
    adjacent, uiVisible,
    barPosition,
    onGoPrev, onGoNext, onSeek,
  }: Props = $props();

  const isVertical = $derived(barPosition === "left" || barPosition === "right");
  const slots = $derived(Array.from({ length: Math.max(0, sliderMax) }, (_, i) => i + 1));

  let dragging  = $state(false);
  let hoverSlot = $state<number | null>(null);
  let gestureContextKey: string | null = null;
  let gestureStartSlot: number | null = null;
  let gesturePointerType: ReaderSeekGesture["pointerType"] = "unknown";

  function slotLabel(slot: number): string {
    if (style === "double" && pageGroups[slot - 1]) {
      const g = pageGroups[slot - 1];
      const span = g.length === 1 ? `${g[0]}` : `${g[0]}–${g[g.length - 1]}`;
      return lastPage > 0 ? `${span} / ${lastPage}` : span;
    }
    return `${slot} / ${sliderMax}`;
  }

  // Jump only when the drag ends; jumping per page loads every page passed over.
  const shownPage = $derived(dragging && hoverSlot != null ? hoverSlot : sliderPage);

  const seekActivation = new SeekActivationGuard();
  let seekRootEl: HTMLElement | null = null;
  let nativeClickCapture: ((event: MouseEvent) => void) | null = null;
  let nativeClickCaptureTimer: ReturnType<typeof setTimeout> | null = null;

  function disarmNativeClickCapture(clearPending: boolean) {
    if (nativeClickCapture) window.removeEventListener("click", nativeClickCapture, true);
    nativeClickCapture = null;
    if (nativeClickCaptureTimer) clearTimeout(nativeClickCaptureTimer);
    nativeClickCaptureTimer = null;
    if (clearPending) seekActivation.clearClickPending();
  }

  function armNativeClickCapture() {
    disarmNativeClickCapture(false);
    const listener = (event: MouseEvent) => {
      const pointerType = "pointerType" in event && typeof event.pointerType === "string" ? event.pointerType : "";
      const withinSeekRoot = !!seekRootEl && !!event.target && seekRootEl.contains(event.target as Node);
      if (!withinSeekRoot) {
        // A release outside the progress controls must not swallow the next unrelated click.
        disarmNativeClickCapture(true);
        return;
      }
      if (event.detail <= 0 && pointerType !== "mouse" && pointerType !== "touch" && pointerType !== "pen") return;
      disarmNativeClickCapture(false);
      if (consumePointerGeneratedClick(seekActivation, event.detail, pointerType)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    nativeClickCapture = listener;
    window.addEventListener("click", listener, true);
    // A browser normally dispatches the generated click immediately after pointerup.
    // Keep a short grace period for delayed click dispatch, but never leave a global
    // capture listener armed indefinitely when no click is produced.
    nativeClickCaptureTimer = setTimeout(() => disarmNativeClickCapture(true), 250);
  }

  function onSegDown(e: PointerEvent, slot: number) {
    if (e.button !== 0 || !e.isPrimary) return;
    // A new gesture supersedes any abandoned capture from a previous pointer sequence.
    disarmNativeClickCapture(true);
    seekActivation.beginPointer(e.pointerId);
    gestureContextKey = seekContextKey;
    gestureStartSlot = slot;
    gesturePointerType = e.pointerType === "mouse" || e.pointerType === "touch" || e.pointerType === "pen"
      ? e.pointerType
      : "unknown";
    dragging = true;
    hoverSlot = slot;
  }

  function onSegEnter(slot: number) {
    hoverSlot = slot;
  }

  function onSegLeave(slot: number) {
    if (dragging) return;
    if (hoverSlot === slot) hoverSlot = null;
  }

  // Pointer-up commits the seek. Consume the following native click so it
  // cannot run a second seek against the still-updating slider state.
  // Keyboard activation has no pointer-down and continues through this handler.
  function onSegClick(e: MouseEvent, slot: number) {
    const pointerType = "pointerType" in e && typeof e.pointerType === "string" ? e.pointerType : "";
    if (consumePointerGeneratedClick(seekActivation, e.detail, pointerType)) return;
    if (dragging) return;
    const keyboard = e.detail === 0 && !pointerType;
    onSeek(slot, {
      input: keyboard ? "keyboard" : "pointer",
      pointerType: keyboard ? "keyboard" :
        pointerType === "mouse" || pointerType === "touch" || pointerType === "pen" ? pointerType : "unknown",
      commit: true,
      startSlot: null,
      releaseSlot: slot,
      hoveredSlot: hoverSlot,
      contextValid: !loading,
      loading,
    });
  }

  function finishPointer(e: PointerEvent, commit: boolean, releasedSlot: number | null) {
    if (!dragging || !seekActivation.finishPointer(e.pointerId, commit)) return;
    // A drag across sibling segments can dispatch click to their common ancestor,
    // so capture and suppress that one native click before it reaches any control.
    if (commit) armNativeClickCapture();
    const target = resolveSeekReleaseSlot(releasedSlot, hoverSlot);
    const contextKey = gestureContextKey;
    const contextValid = canCommitSeek(contextKey, seekContextKey, loading);
    const startSlot = gestureStartSlot;
    const pointerType = gesturePointerType;
    gestureContextKey = null;
    gestureStartSlot = null;
    gesturePointerType = "unknown";
    dragging = false;
    // Keep the native-click guard alive until the browser dispatches the click
    // generated by this pointer gesture. A zero-delay timer can run between
    // pointerup and click on some event paths, causing a second seek.
    onSeek(target, {
      input: "pointer",
      pointerType,
      commit,
      startSlot,
      releaseSlot: releasedSlot,
      hoveredSlot: hoverSlot,
      contextValid,
      loading,
    });
  }

  function releasedSlotAtPointer(e: PointerEvent): number | null {
    const element = document.elementFromPoint(e.clientX, e.clientY);
    const segment = element?.closest<HTMLElement>("[data-seek-slot]");
    const slot = Number(segment?.dataset.seekSlot);
    return Number.isInteger(slot) && slot > 0 ? slot : null;
  }

  function onWinUp(e: PointerEvent) { finishPointer(e, true, releasedSlotAtPointer(e)); }
  function onWinCancel(e: PointerEvent) { finishPointer(e, false, null); }

  $effect(() => {
    if (!dragging) return;
    window.addEventListener("pointerup", onWinUp);
    window.addEventListener("pointercancel", onWinCancel);
    return () => {
      window.removeEventListener("pointerup", onWinUp);
      window.removeEventListener("pointercancel", onWinCancel);
    };
  });

  onDestroy(() => {
    dragging = false;
    gestureContextKey = null;
    gestureStartSlot = null;
    gesturePointerType = "unknown";
    disarmNativeClickCapture(true);
    seekActivation.reset();
  });
</script>

{#snippet segment(slot: number)}
  <button
    type="button"
    class="seg"
    class:done={slot < shownPage}
    class:current={slot === shownPage}
    data-seek-slot={slot}
    disabled={loading}
    onpointerdown={(e) => onSegDown(e, slot)}
    onpointerenter={() => onSegEnter(slot)}
    onpointerleave={() => onSegLeave(slot)}
    onclick={(e) => onSegClick(e, slot)}
  >
    <span class="cell"></span>
    {#if hoverSlot === slot}
      <span class="tip-box" class:tip-v={isVertical} class:tip-right={barPosition === "right"}>
        {slotLabel(slot)}
      </span>
    {/if}
  </button>
{/snippet}

{#if !isVertical}
  <div class="bottombar" class:hidden={!uiVisible} bind:this={seekRootEl}>
    <button class="nav-btn" onclick={onGoPrev}
      disabled={loading || (style === "longstrip" ? !adjacent.prev : (sliderPage === 1 && !adjacent.prev))}>
      <ArrowLeft size={13} weight="light" />
    </button>

    {#if sliderMax > 1}
      <div class="track" class:rtl>
        {#each slots as slot (slot)}
          {@render segment(slot)}
        {/each}
      </div>
    {/if}

    <button class="nav-btn" onclick={onGoNext}
      disabled={loading || (style === "longstrip" ? !adjacent.next : (sliderPage === sliderMax && !adjacent.next))}>
      <ArrowRight size={13} weight="light" />
    </button>
  </div>

{:else}
  <div class="vbar-progress" class:hidden={!uiVisible} bind:this={seekRootEl}>
    {#if sliderMax > 1}
      <div class="vtrack" class:rtl>
        {#each slots as slot (slot)}
          {@render segment(slot)}
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  .bottombar {
    position: fixed; z-index: var(--z-reader-bars);
    bottom: var(--sp-4); left: 50%; transform: translateX(-50%);
    width: min(1320px, calc(100vw - var(--sp-8)));
    display: flex; align-items: center; gap: var(--sp-3);
    padding: var(--sp-2) var(--sp-3);
    border-radius: var(--radius-lg);
    background: var(--frost-bg);
    border: 1px solid var(--frost-border);
    backdrop-filter: var(--frost-blur); -webkit-backdrop-filter: var(--frost-blur);
    box-shadow: var(--frost-shadow);
    transition: opacity 0.25s ease, transform 0.2s ease;
  }
  .bottombar.hidden { opacity: 0; pointer-events: none; transform: translateX(-50%) translateY(8px); }

  .nav-btn { display: flex; align-items: center; justify-content: center; width: 34px; height: 34px; flex-shrink: 0; border-radius: var(--radius-md); border: none; color: var(--text-muted); transition: background var(--t-base), color var(--t-base); }
  .nav-btn:hover:not(:disabled) { background: var(--bg-raised); color: var(--text-primary); }
  .nav-btn:disabled { opacity: 0.25; cursor: default; }

  .track {
    flex: 1;
    display: flex;
    align-items: stretch;
    height: 34px;
    min-width: 0;
  }
  .track.rtl { flex-direction: row-reverse; }

  .vbar-progress {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: 1;
    width: 100%;
    min-height: 0;
    padding: var(--sp-1) 0;
    transition: opacity 0.25s ease;
    pointer-events: none;
  }
  .vbar-progress.hidden { opacity: 0; }

  .vtrack {
    flex: 1;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 0;
    pointer-events: all;
  }
  .vtrack.rtl { flex-direction: column-reverse; }

  .seg {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .seg:disabled { cursor: default; }
  .vtrack .seg { width: 100%; }

  .cell {
    display: block;
    width: calc(100% - 1px);
    height: 3px;
    border-radius: 1px;
    background: var(--border-strong);
    pointer-events: none;
    transition: height 0.15s ease, width 0.15s ease, background var(--t-fast);
  }
  .track:hover .cell { height: 5px; }
  .seg.done .cell,
  .seg.current .cell { background: var(--accent-fg); }

  .vtrack .cell {
    width: 5px;
    height: calc(100% - 1px);
  }
  .vtrack:hover .cell { width: 7px; }
  .vtrack .seg.done .cell,
  .vtrack .seg.current .cell { background: var(--accent); }

  .tip-box {
    position: absolute;
    bottom: calc(100% + 2px);
    left: 50%;
    transform: translateX(-50%);
    background: var(--bg-raised);
    border: 1px solid var(--border-base);
    border-radius: var(--radius-sm);
    padding: 2px 6px;
    font-family: var(--font-ui);
    font-size: var(--text-2xs);
    color: var(--text-secondary);
    white-space: nowrap;
    pointer-events: none;
    z-index: 10;
    letter-spacing: var(--tracking-wide);
  }
  .tip-box.tip-v {
    bottom: auto;
    left: calc(100% + 8px);
    top: 50%;
    transform: translateY(-50%);
  }
  .tip-box.tip-v.tip-right {
    left: auto;
    right: calc(100% + 8px);
  }
</style>
