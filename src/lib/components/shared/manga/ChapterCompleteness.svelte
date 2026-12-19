<script lang="ts">
  import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
  import { loadChapterInventory } from "#lib/core/chapterInventory.ts";
  import { t } from "#lib/i18n/index.svelte.ts";

  interface Props {
    extensionId: string;
    sourceEntryId: string;
    variant?: "default" | "overlay";
  }

  let { extensionId, sourceEntryId, variant = "default" }: Props = $props();

  type LoadState = "idle" | "loading" | "ready" | "unavailable";
  let loadState: LoadState = $state("idle");
  let chapterCount: number | null = $state(null);
  let missingChapterCount: number | null = $state(null);
  let generation = 0;
  let activeController: AbortController | null = null;

  async function loadInventory() {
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
        { signal: controller.signal, priority: "background" },
      );
      if (requestGeneration !== generation || controller.signal.aborted) return;

      const total = inventory.details.chapterCount;
      chapterCount = typeof total === "number" && Number.isFinite(total)
        ? Math.max(0, Math.trunc(total))
        : null;
      missingChapterCount = inventory.missingChapterCount;
      loadState = "ready";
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

  function observeNearViewport(node: HTMLElement) {
    if (typeof IntersectionObserver === "undefined") {
      void loadInventory();
      return {
        destroy() {
          generation++;
          activeController?.abort();
          activeController = null;
        },
      };
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target !== node) continue;

        if (entry.isIntersecting) {
          if (loadState === "idle") void loadInventory();
        } else if (loadState === "loading" && activeController) {
          generation++;
          activeController.abort();
          activeController = null;
          loadState = "idle";
        }
      }
    }, { rootMargin: "160px 0px" });

    observer.observe(node);
    return {
      destroy() {
        generation++;
        activeController?.abort();
        activeController = null;
        observer.disconnect();
      },
    };
  }
</script>

<div class="chapterCompleteness" class:chapterCompletenessOverlay={variant === "overlay"} use:observeNearViewport aria-live="polite">
  {#if chapterCount !== null}
    <span>{t("browse.keyword.chapterCount", { count: chapterCount })}</span>
    {#if missingChapterCount !== null && missingChapterCount > 0}
      <span class="chapterMissing">({t("browse.keyword.missingChapterCount", { count: missingChapterCount })})</span>
    {/if}
  {:else if loadState === "loading"}
    <span>{t("browse.keyword.chapterCountLoading")}</span>
  {:else if loadState === "unavailable"}
    <span>{t("browse.keyword.chapterCountUnavailable")}</span>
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
