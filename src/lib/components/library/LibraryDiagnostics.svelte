<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { tsunagu } from "#lib/server-adapters/tsunagu/index.ts";
  import { libraryState } from "#lib/state/library.svelte.ts";
  import { seriesState, seriesHref } from "#lib/state/series.svelte.ts";
  import { hasLibraryCover, groupDuplicatePairs } from "#lib/core/libraryDiagnostics.ts";
  import type { DuplicatePair, DuplicateMediaSummary } from "#lib/server-adapters/types.ts";
  import type { Manga } from "#lib/types/index.ts";
  import { t } from "#lib/i18n/index.svelte.ts";
  import { X, Copy, ImageSquare, WarningCircle, ArrowSquareOut, CircleNotch, CheckCircle, Info } from "phosphor-svelte";

  interface Props { onClose: () => void }
  let { onClose }: Props = $props();
  let duplicatePairs = $state<DuplicatePair[]>([]);
  let duplicateState: "loading" | "ready" | "unsupported" | "error" = $state("loading");
  let duplicateError = $state("");
  let dismissing = $state<string[]>([]);

  const entries = $derived(libraryState.items.filter(item => item.inLibrary));
  const missingCovers = $derived(entries.filter(item => !hasLibraryCover({
    thumbnailUrl: item.thumbnailUrl,
    metadataCoverUrl: item.metadata?.coverUrl,
    overrideUrl: seriesState.prefsFor(item.id).coverUrl,
  })));
  const removedSources = $derived(entries.filter(item => !!item.extensionRemovedAt));
  const duplicateGroups = $derived(groupDuplicatePairs(duplicatePairs));
  const pairCount = $derived(duplicatePairs.length);

  function pairKey(pair: DuplicatePair): string {
    return [pair.a.id, pair.b.id].sort().join(":");
  }

  function openEntry(entry: DuplicateMediaSummary | Manga): void {
    const href = "externalId" in entry
      ? seriesHref({ id: entry.id, extensionId: entry.extensionId ?? undefined, sourceEntryId: entry.externalId })
      : seriesHref(entry);
    onClose();
    void goto(href);
  }

  async function loadDuplicates(): Promise<void> {
    duplicateState = "loading";
    duplicateError = "";
    try {
      const result = await tsunagu.duplicateSuggestions(100);
      if (result === null) {
        duplicatePairs = [];
        duplicateState = "unsupported";
        return;
      }
      duplicatePairs = result;
      duplicateState = "ready";
    } catch (error) {
      duplicateError = error instanceof Error ? error.message : String(error);
      duplicateState = "error";
    }
  }

  async function dismissPair(pair: DuplicatePair): Promise<void> {
    const key = pairKey(pair);
    if (dismissing.includes(key)) return;
    dismissing = [...dismissing, key];
    try {
      await tsunagu.dismissDuplicate(pair.a.id, pair.b.id);
      duplicatePairs = duplicatePairs.filter(item => pairKey(item) !== key);
    } catch (error) {
      duplicateError = error instanceof Error ? error.message : String(error);
    } finally {
      dismissing = dismissing.filter(item => item !== key);
    }
  }

  onMount(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    void loadDuplicates();
    return () => window.removeEventListener("keydown", onKeyDown);
  });
</script>

<div class="overlay" role="presentation">
  <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="diagnostics-title">
    <header class="dialog-header">
      <div class="heading-wrap">
        <span class="eyebrow">{t("library.diagnostics.eyebrow")}</span>
        <h2 id="diagnostics-title">{t("library.diagnostics.title")}</h2>
        <p>{t("library.diagnostics.description")}</p>
      </div>
      <button class="close-btn" type="button" onclick={onClose} title={t("common.close")}><X size={17} /></button>
    </header>

    <div class="summary">
      <div class="summary-item"><Copy size={16} /><strong>{pairCount}</strong><span>{t("library.diagnostics.duplicatePairs")}</span></div>
      <div class="summary-item"><ImageSquare size={16} /><strong>{missingCovers.length}</strong><span>{t("library.diagnostics.missingCovers")}</span></div>
      <div class="summary-item"><WarningCircle size={16} /><strong>{removedSources.length}</strong><span>{t("library.diagnostics.removedSources")}</span></div>
    </div>

    <div class="content">
      <section class="section">
        <div class="section-heading">
          <div>
            <h3>{t("library.diagnostics.duplicatesTitle")}</h3>
            <p>{t("library.diagnostics.duplicatesDescription")}</p>
          </div>
          <button class="subtle-btn" type="button" onclick={() => void loadDuplicates()} disabled={duplicateState === "loading"}>
            {#if duplicateState === "loading"}<CircleNotch class="spin" size={13} />{:else}<ArrowSquareOut size={13} />{/if}
            {t("common.refresh")}
          </button>
        </div>

        {#if duplicateState === "loading"}
          <div class="state"><CircleNotch size={18} class="spin" /><span>{t("library.diagnostics.loadingDuplicates")}</span></div>
        {:else if duplicateState === "unsupported"}
          <div class="state"><Info size={17} /><span>{t("library.diagnostics.duplicatesUnsupported")}</span></div>
        {:else if duplicateState === "error"}
          <div class="state error-state"><WarningCircle size={17} /><span>{duplicateError || t("library.diagnostics.duplicatesFailed")}</span></div>
        {:else if duplicatePairs.length === 0}
          <div class="state"><CheckCircle size={17} /><span>{t("library.diagnostics.noDuplicates")}</span></div>
        {:else}
          {#each duplicateGroups as group (group.id)}
            <div class="duplicate-group">
              <div class="group-label">
                <strong>{t("library.diagnostics.groupSummary", { entries: group.entries.length, pairs: group.pairs.length })}</strong>
                <span>{t("library.diagnostics.reviewOnly")}</span>
              </div>
              {#each group.pairs as pair (pairKey(pair))}
                <div class="pair">
                  <button class="entry-btn" type="button" onclick={() => openEntry(pair.a)}>
                    <span class="entry-title">{pair.a.title}</span>
                    <span class="entry-source">{pair.a.sourceName ?? pair.a.extensionName}</span>
                  </button>
                  <span class="pair-link">↔</span>
                  <button class="entry-btn" type="button" onclick={() => openEntry(pair.b)}>
                    <span class="entry-title">{pair.b.title}</span>
                    <span class="entry-source">{pair.b.sourceName ?? pair.b.extensionName}</span>
                  </button>
                  <span class:confident={pair.certain} class="confidence">{pair.certain ? t("library.diagnostics.sameMetadata") : t("library.diagnostics.sameName")}</span>
                  <button class="dismiss-btn" type="button" onclick={() => void dismissPair(pair)} disabled={dismissing.includes(pairKey(pair))}>
                    {#if dismissing.includes(pairKey(pair))}<CircleNotch size={12} class="spin" />{:else}{t("library.diagnostics.notDuplicates")}{/if}
                  </button>
                </div>
              {/each}
            </div>
          {/each}
        {/if}
        {#if duplicateError && duplicateState !== "error"}<p class="inline-error">{duplicateError}</p>{/if}
        <p class="safety-note">{t("library.diagnostics.noAutomaticMerge")}</p>
      </section>

      <section class="section">
        <div class="section-heading"><div><h3>{t("library.diagnostics.missingCoversTitle")}</h3><p>{t("library.diagnostics.missingCoversDescription")}</p></div></div>
        {#if missingCovers.length === 0}
          <div class="state"><CheckCircle size={17} /><span>{t("library.diagnostics.noMissingCovers")}</span></div>
        {:else}
          <div class="issue-list">
            {#each missingCovers as item (item.id)}
              <div class="issue-row">
                <div><strong>{item.title}</strong><span>{item.sourceName ?? t("library.diagnostics.unknownSource")}</span></div>
                <button class="subtle-btn" type="button" onclick={() => openEntry(item)}>{t("library.diagnostics.openEntry")}<ArrowSquareOut size={12} /></button>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="section">
        <div class="section-heading"><div><h3>{t("library.diagnostics.removedSourcesTitle")}</h3><p>{t("library.diagnostics.removedSourcesDescription")}</p></div></div>
        {#if removedSources.length === 0}
          <div class="state"><CheckCircle size={17} /><span>{t("library.diagnostics.noRemovedSources")}</span></div>
        {:else}
          <div class="issue-list">
            {#each removedSources as item (item.id)}
              <div class="issue-row">
                <div>
                  <strong>{item.title}</strong>
                  <span>{t("library.diagnostics.sourceRemovedAt", { source: item.sourceName ?? t("library.diagnostics.unknownSource"), date: item.extensionRemovedAt ? new Date(item.extensionRemovedAt).toLocaleDateString() : "" })}</span>
                </div>
                <button class="subtle-btn" type="button" onclick={() => openEntry(item)}>{t("library.diagnostics.openEntry")}<ArrowSquareOut size={12} /></button>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    </div>

    <footer class="dialog-footer">
      <span>{t("library.diagnostics.footer")}</span>
      <button class="done-btn" type="button" onclick={onClose}>{t("common.done")}</button>
    </footer>
  </section>
</div>

<style>
  .overlay { position: fixed; inset: 0; z-index: var(--z-modal); display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(0,0,0,.68); backdrop-filter: blur(7px); animation: fadeIn .14s ease both; }
  .dialog { display: flex; flex-direction: column; width: min(980px, calc(100vw - 32px)); max-height: min(86vh, 900px); overflow: hidden; border: 1px solid var(--border-base); border-radius: var(--radius-xl); background: var(--bg-base); box-shadow: 0 24px 90px rgba(0,0,0,.55); animation: screenIn .18s cubic-bezier(.16,1,.3,1) both; }
  .dialog-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 22px 24px 16px; border-bottom: 1px solid var(--border-dim); }
  .eyebrow { display: block; margin-bottom: 5px; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  h2 { margin: 0; color: var(--text-primary); font-family: var(--font-ui); font-size: var(--text-lg); font-weight: var(--weight-semibold); }
  .heading-wrap p { margin: 6px 0 0; color: var(--text-muted); font-size: var(--text-sm); }
  .close-btn { display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; flex-shrink: 0; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); cursor: pointer; }
  .summary { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; padding: 14px 24px; border-bottom: 1px solid var(--border-dim); }
  .summary-item { display: flex; align-items: center; gap: 9px; color: var(--text-muted); }
  .summary-item strong { color: var(--text-primary); font-variant-numeric: tabular-nums; font-size: var(--text-base); }
  .summary-item span { color: var(--text-faint); font-size: var(--text-xs); }
  .content { overflow: auto; padding: 5px 24px 20px; }
  .section { padding: 19px 0; border-bottom: 1px solid var(--border-dim); }
  .section:last-child { border-bottom: 0; }
  .section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
  h3 { margin: 0; color: var(--text-primary); font-family: var(--font-ui); font-size: var(--text-sm); font-weight: var(--weight-semibold); }
  .section-heading p { max-width: 700px; margin: 4px 0 0; color: var(--text-faint); font-size: var(--text-xs); line-height: 1.5; }
  .subtle-btn, .dismiss-btn, .done-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); padding: 6px 9px; font-family: var(--font-ui); font-size: var(--text-2xs); white-space: nowrap; cursor: pointer; }
  .subtle-btn:hover, .dismiss-btn:hover { color: var(--text-primary); border-color: var(--border-strong); }
  .dismiss-btn { color: var(--text-faint); }
  .dismiss-btn:disabled { opacity: .5; cursor: default; }
  .done-btn { border-color: var(--accent-dim); color: var(--accent-fg); background: var(--accent-muted); padding: 7px 13px; }
  .state { display: flex; align-items: center; justify-content: center; gap: 9px; min-height: 64px; color: var(--text-faint); font-size: var(--text-xs); }
  .error-state, .inline-error { color: var(--color-error); }
  .inline-error { margin: 8px 0 0; font-size: var(--text-xs); }
  .duplicate-group { margin-top: 10px; overflow: hidden; border: 1px solid var(--border-dim); border-radius: var(--radius-md); }
  .group-label { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 11px; background: var(--bg-raised); color: var(--text-muted); font-size: var(--text-xs); }
  .group-label span { color: var(--text-faint); font-size: var(--text-2xs); }
  .pair { display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr) auto auto; align-items: center; gap: 10px; padding: 10px 11px; border-top: 1px solid var(--border-dim); }
  .entry-btn { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; border: 0; padding: 0; background: transparent; color: var(--text-primary); text-align: left; cursor: pointer; }
  .entry-title { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--text-xs); }
  .entry-source { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 3px; color: var(--text-faint); font-size: var(--text-2xs); }
  .pair-link { color: var(--text-faint); }
  .confidence { color: var(--text-faint); font-size: var(--text-2xs); white-space: nowrap; }
  .confidence.confident { color: var(--accent-fg); }
  .issue-list { display: flex; flex-direction: column; gap: 1px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); overflow: hidden; }
  .issue-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 11px; background: var(--bg-raised); }
  .issue-row + .issue-row { border-top: 1px solid var(--border-dim); }
  .issue-row > div { display: flex; flex-direction: column; min-width: 0; }
  .issue-row strong { color: var(--text-primary); font-size: var(--text-xs); font-weight: var(--weight-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .issue-row span { margin-top: 3px; color: var(--text-faint); font-size: var(--text-2xs); }
  .safety-note { margin: 10px 0 0; padding: 8px 10px; border-left: 2px solid var(--border-strong); color: var(--text-faint); font-size: var(--text-2xs); line-height: 1.5; }
  .dialog-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 13px 24px; border-top: 1px solid var(--border-dim); }
  .dialog-footer span { color: var(--text-faint); font-size: var(--text-2xs); }
  .spin { animation: spin 1s linear infinite; }
  @media (max-width: 760px) {
    .overlay { padding: 10px; }
    .dialog { width: 100%; max-height: 92vh; }
    .dialog-header, .dialog-footer { padding-left: 15px; padding-right: 15px; }
    .summary { padding: 12px 15px; gap: 6px; }
    .summary-item { gap: 5px; flex-wrap: wrap; }
    .summary-item span { width: 100%; }
    .content { padding-left: 15px; padding-right: 15px; }
    .pair { grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); }
    .confidence, .dismiss-btn { grid-column: span 1; }
  }
</style>
