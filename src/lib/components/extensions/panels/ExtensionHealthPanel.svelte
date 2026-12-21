<script lang="ts">
  import { CircleNotch, CheckCircle, WarningCircle, X, Books, ArrowsClockwise, DownloadSimple } from "phosphor-svelte";
  import type { Extension } from "#lib/server-adapters/types.ts";
  import type { ExtensionHealthRecord } from "#lib/types/settings.ts";
  import { langBadge } from "#lib/core/lang.ts";
  import { buildExtensionHealthReport, filterExtensionsByHealth, summarizeExtensionHealth, type ExtensionHealthFilter } from "#lib/components/extensions/lib/extensionHealth.ts";
  import { t } from "#lib/i18n/index.svelte.ts";

  interface Props {
    extensions: Extension[];
    healthRecords: Record<string, ExtensionHealthRecord>;
    libraryCounts: Record<string, number>;
    checkingIds: Set<string>;
    scanning: boolean;
    progress: { completed: number; total: number };
    onCheck: (extension: Extension) => void;
    onScan: () => void;
    onStopScan: () => void;
    onClose: () => void;
  }

  let { extensions, healthRecords, libraryCounts, checkingIds, scanning, progress, onCheck, onScan, onStopScan, onClose }: Props = $props();
  let filter = $state<ExtensionHealthFilter>("all");

  const summary = $derived(summarizeExtensionHealth(extensions, healthRecords));
  const visible = $derived(filterExtensionsByHealth(extensions, healthRecords, filter));
  const progressPercent = $derived(progress.total > 0 ? Math.min(100, (progress.completed / progress.total) * 100) : 0);

  function checkedTime(record: ExtensionHealthRecord): string {
    return new Date(record.checkedAt).toLocaleString();
  }

  function downloadReport() {
    const report = buildExtensionHealthReport(extensions, healthRecords, libraryCounts);
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    anchor.href = url;
    anchor.download = `moku-source-health-${stamp}.json`;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

<section class="health-panel" aria-label={t("extensions.health.title")}>
  <header class="health-header">
    <div class="health-heading">
      <div class="health-heading-icon"><CheckCircle size={16} weight="regular" /></div>
      <div>
        <h2>{t("extensions.health.title")}</h2>
        <p>{t("extensions.health.description")}</p>
      </div>
    </div>
    <div class="health-actions">
      {#if scanning}
        <span class="scan-progress-label">{t("extensions.health.progress", { completed: progress.completed, total: progress.total })}</span>
        <button class="stop-btn" type="button" onclick={onStopScan}>{t("extensions.health.stop")}</button>
      {:else}
        <button class="scan-btn" type="button" disabled={summary.enabled === 0} onclick={onScan}>
          <ArrowsClockwise size={13} weight="bold" />
          {t("extensions.health.checkAll")}
        </button>
      {/if}
      <button class="export-btn" type="button" onclick={downloadReport} title={t("extensions.health.exportReport")}>
        <DownloadSimple size={13} weight="bold" /> {t("extensions.health.exportReport")}
      </button>
      <button class="close-btn" type="button" onclick={onClose} title={t("extensions.health.close")} aria-label={t("extensions.health.close")}>
        <X size={14} weight="bold" />
      </button>
    </div>
  </header>

  {#if scanning}
    <div class="scan-track" role="progressbar" aria-valuemin="0" aria-valuemax={progress.total} aria-valuenow={progress.completed}>
      <div class="scan-fill" style="width:{progressPercent}%"></div>
    </div>
  {/if}

  <div class="health-stats">
    <button type="button" class:stat-active={filter === "all"} onclick={() => filter = "all"}>
      <strong>{summary.total}</strong><span>{t("extensions.health.filterAll")}</span>
    </button>
    <button type="button" class:stat-active={filter === "operational"} onclick={() => filter = "operational"}>
      <strong class="stat-good">{summary.operational}</strong><span>{t("extensions.health.summaryOperational")}</span>
    </button>
    <button type="button" class:stat-active={filter === "issues"} onclick={() => filter = "issues"}>
      <strong class="stat-bad">{summary.issues}</strong><span>{t("extensions.health.summaryIssues")}</span>
    </button>
    <button type="button" class:stat-active={filter === "unchecked"} onclick={() => filter = "unchecked"}>
      <strong>{summary.unchecked}</strong><span>{t("extensions.health.summaryUnchecked")}</span>
    </button>
    <button type="button" class:stat-active={filter === "disabled"} onclick={() => filter = "disabled"}>
      <strong>{summary.disabled}</strong><span>{t("extensions.health.summaryDisabled")}</span>
    </button>
  </div>

  <div class="health-list" aria-live="polite">
    {#if visible.length === 0}
      <div class="health-empty">{t("extensions.health.noMatches")}</div>
    {:else}
      {#each visible as extension (extension.id)}
        {@const record = healthRecords[extension.id] ?? null}
        {@const checking = checkingIds.has(extension.id)}
        {@const linkedWorks = libraryCounts[extension.packageName] ?? 0}
        <div class="health-row">
          <div class="health-source">
            <div class="source-name">{extension.displayName || extension.name}</div>
            <div class="source-meta">
              <span class="lang-tag">{langBadge(extension.lang)}</span>
              <span>{extension.packageName}</span>
              <span>v{extension.version}</span>
              {#if linkedWorks > 0}
                <span class="library-count"><Books size={10} weight="fill" /> {t("extensions.health.linkedWorks", { count: linkedWorks })}</span>
              {/if}
            </div>
            {#if !extension.enabled}
              <div class="source-state state-disabled">{t("extensions.health.disabled")}</div>
            {:else if checking}
              <div class="source-state"><CircleNotch size={11} class="anim-spin" /> {t("extensions.health.checking")}</div>
            {:else if !record}
              <div class="source-state state-muted">{t("extensions.health.notChecked")}</div>
            {:else if record.status === "ok"}
              <div class="source-state state-good"><CheckCircle size={11} /> {t("extensions.health.operational", { count: record.resultCount ?? 0 })}</div>
            {:else}
              <div class="source-state state-bad"><WarningCircle size={11} /> {record.message ?? t("extensions.health.unknownIssue")}</div>
              {#if record.errorCode}<span class="error-code">{record.errorCode}</span>{/if}
            {/if}
            {#if record}
              <div class="checked-at">{t("extensions.health.lastCheck", { time: checkedTime(record) })}</div>
            {/if}
          </div>
          <div class="health-row-action">
            {#if extension.enabled}
              <button type="button" class="check-btn" disabled={scanning || checking} onclick={() => onCheck(extension)} title={t("extensions.health.check")}>
                {#if checking}<CircleNotch size={12} class="anim-spin" />{:else}<ArrowsClockwise size={12} />{/if}
              </button>
            {/if}
          </div>
        </div>
      {/each}
    {/if}
  </div>
  <footer class="health-footer">{t("extensions.health.scanNote")}</footer>
</section>

<style>
  .health-panel { display: flex; flex-direction: column; gap: var(--sp-3); padding: var(--sp-3) var(--sp-6); border-bottom: 1px solid var(--border-dim); background: var(--bg-surface); flex: 0 0 auto; max-height: 48vh; }
  .health-header { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-4); flex: 0 0 auto; }
  .health-heading { display: flex; align-items: center; gap: var(--sp-3); min-width: 0; }
  .health-heading-icon { width: 30px; height: 30px; border: 1px solid var(--accent-dim); background: var(--accent-muted); border-radius: var(--radius-md); color: var(--accent-fg); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
  .health-heading h2 { margin: 0; font-size: var(--text-sm); color: var(--text-primary); font-weight: var(--weight-medium); }
  .health-heading p { margin: 2px 0 0; color: var(--text-faint); font-size: var(--text-2xs); line-height: 1.45; }
  .health-actions { display: flex; align-items: center; gap: var(--sp-2); flex: 0 0 auto; }
  .scan-progress-label { color: var(--text-muted); font-family: var(--font-ui); font-size: var(--text-2xs); white-space: nowrap; }
  .scan-btn, .stop-btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--sp-2); padding: 6px 10px; border-radius: var(--radius-md); font-size: var(--text-xs); white-space: nowrap; border: 1px solid var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); }
  .scan-btn:disabled { opacity: .4; cursor: default; }
  .stop-btn { border-color: color-mix(in srgb, var(--color-error) 35%, var(--border-dim)); background: var(--color-error-bg); color: var(--color-error); }
  .export-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-muted); font-size: var(--text-xs); white-space: nowrap; cursor: pointer; }
  .export-btn:hover { border-color: var(--accent-dim); color: var(--accent-fg); background: var(--accent-muted); }
  .close-btn { width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border-dim); border-radius: var(--radius-md); color: var(--text-faint); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-raised); }
  .scan-track { height: 3px; border-radius: 3px; overflow: hidden; background: var(--bg-overlay); flex: 0 0 auto; }
  .scan-fill { height: 100%; background: var(--accent); transition: width .18s ease; }
  .health-stats { display: flex; flex-wrap: wrap; align-items: stretch; gap: var(--sp-2); flex: 0 0 auto; }
  .health-stats button { display: flex; align-items: center; gap: var(--sp-2); padding: 5px 9px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); color: var(--text-muted); background: var(--bg-raised); }
  .health-stats button:hover, .health-stats button.stat-active { border-color: var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); }
  .health-stats strong { font-family: var(--font-ui); font-size: var(--text-xs); font-weight: var(--weight-semibold); font-variant-numeric: tabular-nums; }
  .health-stats span { font-size: var(--text-2xs); }
  .stat-good { color: var(--color-success); }
  .stat-bad { color: var(--color-error); }
  .health-list { min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 1px; }
  .health-row { display: flex; align-items: center; gap: var(--sp-3); padding: 8px 9px; border: 1px solid transparent; border-radius: var(--radius-md); }
  .health-row:hover { background: var(--bg-raised); border-color: var(--border-dim); }
  .health-source { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
  .source-name { color: var(--text-secondary); font-size: var(--text-sm); font-weight: var(--weight-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .source-meta { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sp-2); color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); }
  .lang-tag { padding: 1px 5px; background: var(--bg-overlay); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); letter-spacing: var(--tracking-wide); }
  .library-count { display: inline-flex; align-items: center; gap: 3px; color: var(--text-muted); }
  .source-state { display: flex; align-items: center; gap: 5px; color: var(--text-muted); font-size: var(--text-xs); }
  .state-good { color: var(--color-success); }
  .state-bad { color: var(--color-error); }
  .state-muted, .state-disabled { color: var(--text-faint); }
  .checked-at { color: var(--text-faint); font-size: var(--text-2xs); }
  .error-code { width: fit-content; font-family: var(--font-ui); color: var(--color-error); font-size: 9px; letter-spacing: var(--tracking-wide); }
  .health-row-action { flex: 0 0 auto; }
  .check-btn { width: 27px; height: 27px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border-dim); border-radius: var(--radius-md); color: var(--text-muted); background: var(--bg-raised); }
  .check-btn:hover:not(:disabled) { color: var(--accent-fg); border-color: var(--accent-dim); }
  .check-btn:disabled { opacity: .4; }
  .health-empty { padding: var(--sp-5); color: var(--text-faint); text-align: center; font-size: var(--text-xs); }
  .health-footer { color: var(--text-faint); font-size: var(--text-2xs); line-height: 1.4; flex: 0 0 auto; }
  @media (max-width: 820px) {
    .health-panel { padding-inline: var(--sp-3); max-height: 55vh; }
    .health-header { align-items: flex-start; flex-direction: column; }
    .health-actions { width: 100%; }
    .health-actions .scan-btn, .health-actions .stop-btn, .health-actions .export-btn { flex: 1; }
  }
</style>
