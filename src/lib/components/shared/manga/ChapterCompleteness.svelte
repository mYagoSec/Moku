<script lang="ts">
  import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
  import { loadChapterInventory } from "#lib/core/chapterInventory.ts";
  import { t } from "#lib/i18n/index.svelte.ts";

  interface Props {
    extensionId: string;
    sourceEntryId: string;
    chapterCount?: number;
    variant?: "default" | "overlay";
    eager?: boolean;
  }

  let {
    extensionId,
    sourceEntryId,
    chapterCount: initialChapterCount,
    variant = "default",
    eager = false,
  }: Props = $props();

  type LoadState = "idle" | "loading" | "ready" | "unavailable";
  let loadState: LoadState = $state("idle");
  let chapterCount: number | null = $state(
    typeof initialChapterCount === "number" && Number.isFinite(initialChapterCount)
      ? Math.max(0, Math.trunc(initialChapterCount))
      : null,
  );
  let missingChapterCount: number | null = $state(null);
  let generation = 0;
  let activeController: AbortController | null = null;

  $effect(() => {
    chapterCount = typeof initialChapterCount === "number" && Number.isFinite(initialChapterCount)
      ? Math.max(0, Math.trunc(initialChapterCount))
      : null;
  });

  function applyInventory(inventory: Awaited<ReturnType<typeof loadChapterInventory>>) {
    const total = Array.isArray(inventory.details.chapters)
      ? inventory.details.chapters.length
      : inventory.details.chapterCount;
    chapterCount = typeof total === "number" && Number.isFinite(total)
      ? Math.max(0, Math.trunc(total))
      : chapterCount;
    missingChapterCount = inventory.missingChapterCount;
    loadState = "ready";
  }

  async function loadInventory(priority: "background" | "interactive" = "interactive") {
    if (loadState === "loading" && priority === "interactive" && activeController) {
      // Subscribe again to promote a still-queued visible-card request in the shared inventory queue.
      const controller = activeController;
      const requestGeneration = generation;
      try {
        const inventory = await loadChapterInventory(
          extensionId,
          sourceEntryId,
          () => tsunagu.mangaInfo(extensionId, sourceEntryId, true),
          { signal: controller.signal, priority: "interactive" },
        );
        if (requestGeneration === generation && !controller.signal.aborted) applyInventory(inventory);
      } catch {
        // The original shared consumer owns the visible loading/error state.
      }
      return;
    }
    if (loadState !== "idle") return;
    if (!extensionId.trim() || !sourceEntryId.trim()) {
      loadState = "unavailable";
      return;
    }

    const controller = new AbortController();
    activeController = controller;
    loadState = "loading";
    const requestGeneration = ++generation;

    try {
      const inventory = await loadChapterInventory(
        extensionId,
        sourceEntryId,
        () => tsunagu.mangaInfo(extensionId, sourceEntryId, true),
        { signal: controller.signal, priority },
      );
      if (requestGeneration !== generation || controller.signal.aborted) return;

      applyInventory(inventory);
    } catch (error) {
      if (requestGeneration !== generation) return;
      if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
        loadState = "idle";
      } else {
        loadState = "unavailable";
      }
    } finally {
      if (activeController === controller) activeController = null;
    }
  }

  function observeUserInterest(node: HTMLElement, initialLoadVisibleCard: boolean) {
    const card = node.closest<HTMLElement>(".srchCard") ?? node.parentElement ?? node;
    let hoverTimer: ReturnType<typeof setTimeout> | null = null;
    let visibilityObserver: IntersectionObserver | null = null;
    let loadVisibleCard = initialLoadVisibleCard;

    const observeVisibleCard = () => {
      visibilityObserver?.disconnect();
      visibilityObserver = null;
      if (!loadVisibleCard || loadState !== "idle" || typeof IntersectionObserver === "undefined") return;

      // In migration mode, enrich cards entering the viewport without querying every off-screen result.
      visibilityObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          visibilityObserver?.disconnect();
          visibilityObserver = null;
          void loadInventory("background");
        }
      }, { rootMargin: "120px 0px" });
      visibilityObserver.observe(card);
    };

    observeVisibleCard();

    const cancelHoverTimer = () => {
      if (hoverTimer === null) return;
      clearTimeout(hoverTimer);
      hoverTimer = null;
    };

    const onPointerEnter = () => {
      if ((loadState !== "idle" && loadState !== "loading") || hoverTimer !== null) return;
      // Don't start remote work for a card the pointer merely passes over.
      // Sustained hover promotes a queued background request to interactive priority.
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        void loadInventory("interactive");
      }, 450);
    };

    const onPointerLeave = cancelHoverTimer;
    const onFocusIn = () => {
      cancelHoverTimer();
      void loadInventory();
    };

    card.addEventListener("pointerenter", onPointerEnter);
    card.addEventListener("pointerleave", onPointerLeave);
    card.addEventListener("focusin", onFocusIn);

    return {
      update(_node: HTMLElement, nextLoadVisibleCard: boolean) {
        if (nextLoadVisibleCard === loadVisibleCard) return;
        loadVisibleCard = nextLoadVisibleCard;
        observeVisibleCard();
      },
      destroy() {
        cancelHoverTimer();
        visibilityObserver?.disconnect();
        generation++;
        activeController?.abort();
        activeController = null;
        card.removeEventListener("pointerenter", onPointerEnter);
        card.removeEventListener("pointerleave", onPointerLeave);
        card.removeEventListener("focusin", onFocusIn);
      },
    };
  }
</script>

<div class="chapterCompleteness" class:chapterCompletenessOverlay={variant === "overlay"} use:observeUserInterest={eager} aria-live="polite">
  {#if chapterCount !== null}
    <span>{t("browse.keyword.chapterCount", { count: chapterCount })}</span>
  {:else if loadState === "loading"}
    <span>{t("browse.keyword.chapterCountLoading")}</span>
  {:else if loadState === "unavailable"}
    <span>{t("browse.keyword.chapterCountUnavailable")}</span>
  {/if}
  {#if missingChapterCount !== null && missingChapterCount > 0}
    <span class="chapterMissing">({t("browse.keyword.missingChapterCount", { count: missingChapterCount })})</span>
  {/if}
</div>

<style>
  .chapterCompleteness {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 3px 6px;
    min-width: 0;
    color: var(--text-muted);
    font-family: var(--font-ui);
    font-size: 10px;
    line-height: 1.35;
  }
  .chapterMissing { color: var(--color-warning, #d6a45c); }
  .chapterCompletenessOverlay { color: rgba(255,255,255,.78); text-shadow: 0 1px 4px rgba(0,0,0,.8); }
  .chapterCompletenessOverlay .chapterMissing { color: #f0c27d; }
</style>
