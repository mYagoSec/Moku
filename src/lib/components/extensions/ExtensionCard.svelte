<script lang="ts">
  import { CircleNotch, CaretRight, CaretDown, Books, ImageSquare, BookOpenText, FilmSlate, GearSix } from "phosphor-svelte";
  import ExtensionIcon from "#lib/components/extensions/ExtensionIcon.svelte";
  import type { Extension } from "#lib/server-adapters/types.ts";
  import type { ExtensionHealthRecord } from "#lib/types/settings.ts";
  import type { ExtensionSetupAssessment } from "#lib/components/extensions/lib/extensionCredentialHints.ts";
  import { langBadge } from "#lib/core/lang.ts";
  import { isHealthCheckLanguage } from "#lib/components/extensions/lib/extensionHealth.ts";
  import { pressOnKey } from "#lib/core/ui/pressable.ts";
  import { t } from "#lib/i18n/index.svelte.ts";

  function contentTypeIcon(ct: Extension["contentType"]) {
    if (ct === "NOVEL") return BookOpenText;
    if (ct === "ANIME") return FilmSlate;
    return ImageSquare;
  }

  type SourceEntry = { id: string; displayName: string };

  interface Props {
    base:         string;
    groupKey:     string;
    primary:      Extension;
    variants:     Extension[];
    expanded:     boolean;
    working:      Set<string>;
    anims:        boolean;
    sources:      SourceEntry[];
    libraryCount: number;
    preferenceAssessments: Record<string, ExtensionSetupAssessment>;
    healthRecords: Record<string, ExtensionHealthRecord>;
    checkingHealthIds: Set<string>;
    healthScanRunning: boolean;
    onCheckHealth: (extension: Extension) => void;
    onToggle:     (groupKey: string) => void;
    onMutate:     (extensionId: string, op: "install" | "update" | "uninstall") => void;
    onLibrary:    (extensionId: string, extensionName: string, iconUrl: string) => void;
    onSettings:   (extensionId: string, extensionName: string, iconUrl: string) => void;
  }

  let { base, groupKey, primary, variants, expanded, working, anims, sources, libraryCount, preferenceAssessments, healthRecords, checkingHealthIds, healthScanRunning, onCheckHealth, onToggle, onMutate, onLibrary, onSettings }: Props = $props();

  const clickable = $derived(primary.installed);

  const hasVariants = $derived(variants.length > 0);

  const CtIcon = $derived(contentTypeIcon(primary.contentType));
  const primaryHealth = $derived(isHealthCheckLanguage(primary.lang) ? healthRecords[primary.id] ?? null : null);
  const healthTime = (record: ExtensionHealthRecord) => new Date(record.checkedAt).toLocaleString();
  const setupAssessment = $derived.by(() => {
    const assessments = [primary, ...variants]
      .map((extension) => preferenceAssessments[extension.id])
      .filter((assessment): assessment is ExtensionSetupAssessment => !!assessment?.mayNeedSetup);
    return assessments.find((assessment) => assessment.explicitlyRequired) ?? assessments[0] ?? null;
  });
</script>

<div class="group">
  {#snippet rowBody()}
    <ExtensionIcon src={primary.iconUrl} alt={primary.name} class="icon" />
    <div class="info">
      <span class="name">{base}</span>
      <span class="meta">
        <span class="type-tag" title={primary.contentType}>
          <CtIcon size={10} weight="regular" />
        </span>
        <span class="lang-tag">{langBadge(primary.lang)}</span>
        {#if primary.installed}
          <span class="lib-badge" class:lib-badge-empty={libraryCount === 0}>
            <Books size={10} weight={libraryCount > 0 ? "fill" : "regular"} />
            {libraryCount > 0 ? libraryCount : 0}
            
          </span>
        {/if}
        v{primary.version}
        {#if setupAssessment}
          <span class="credential-setup-pill" class:credential-setup-required={setupAssessment.explicitlyRequired}
            title={t("extensions.card.setupHint")}>
            {t(setupAssessment.explicitlyRequired ? "extensions.card.requiredSetup" : "extensions.card.possibleSetup")}
          </span>
          <button type="button" class="credential-setup-action"
            title={t("extensions.card.configure")}
            aria-label={t("extensions.card.configure")}
            onclick={(event) => { event.stopPropagation(); onSettings(primary.id, base, primary.iconUrl ?? ""); }}>
            <GearSix size={11} weight="bold" />
            <span>{t("extensions.card.configure")}</span>
          </button>
        {/if}
        {#if primaryHealth && primary.enabled}
          <span class="health-pill" class:health-pill-error={primaryHealth.status === "error"}
            title={t("extensions.health.lastCheck", { time: healthTime(primaryHealth) })}>
            {#if primaryHealth.status === "ok"}
              {t("extensions.health.operational", { count: primaryHealth.resultCount ?? 0 })}
            {:else}
              {primaryHealth.message ?? t("extensions.health.unknownIssue")}
            {/if}
          </span>
        {/if}
        {#if primaryHealth?.status === "error" && libraryCount > 0}
          <span class="health-library-warning">{t("extensions.card.savedWorksCaution", { count: libraryCount })}</span>
        {/if}
      </span>
    </div>

    {#if primary.installed && primary.enabled && isHealthCheckLanguage(primary.lang)}
      <button class="health-check-btn" disabled={healthScanRunning || checkingHealthIds.has(primary.id)}
        onclick={(event) => { event.stopPropagation(); onCheckHealth(primary); }}
        title={t("extensions.health.check")}>
        {#if checkingHealthIds.has(primary.id)}
          <CircleNotch size={13} weight="light" class="anim-spin" />
        {:else}
          ↻
        {/if}
      </button>
    {/if}
    {#if working.has(primary.id)}
      <CircleNotch size={14} weight="light" class="anim-spin" style="color:var(--text-faint)" />
    {:else if primary.needsUpdate}
      <div class="row-actions">
        <button class="action-btn"     onclick={(e) => { e.stopPropagation(); onMutate(primary.id, "update"); }}>{t("common.update")}</button>
        <button class="action-btn-dim" onclick={(e) => { e.stopPropagation(); onMutate(primary.id, "uninstall"); }}>{t("common.remove")}</button>
      </div>
    {:else if primary.installed}
      <div class="row-actions">
        <button class="action-btn-dim" onclick={(e) => { e.stopPropagation(); onMutate(primary.id, "uninstall"); }}>{t("common.remove")}</button>
      </div>
    {:else}
      <button class="action-btn" onclick={() => onMutate(primary.id, "install")}>{t("common.install")}</button>
    {/if}

    {#if hasVariants}
      <button class="expand-btn" onclick={(e) => { e.stopPropagation(); onToggle(groupKey); }} title={t("extensions.card.languages", { count: variants.length + 1 })}>
        {#if expanded}<CaretDown size={12} weight="light" />{:else}<CaretRight size={12} weight="light" />{/if}
        <span class="expand-count">{variants.length + 1}</span>
      </button>
    {/if}
  {/snippet}

  {#if clickable}
    <div class="row row-clickable" role="button" tabindex="0" onclick={() => onLibrary(primary.id, base, primary.iconUrl ?? '')} onkeydown={pressOnKey}>
      {@render rowBody()}
    </div>
  {:else}
    <div class="row">{@render rowBody()}</div>
  {/if}

  {#if expanded && hasVariants}
    <div class="variants" class:variants-anim={anims}>
      {#each variants as v}
        {@const variantHealth = isHealthCheckLanguage(v.lang) ? healthRecords[v.id] ?? null : null}
        {@const variantSetup = preferenceAssessments[v.id]}
        <div class="variant-row">
          <span class="lang-tag">{langBadge(v.lang)}</span>
          {#if variantSetup?.mayNeedSetup}
            <span class="credential-setup-pill" class:credential-setup-required={variantSetup.explicitlyRequired} title={t("extensions.card.setupHint")}>{t(variantSetup.explicitlyRequired ? "extensions.card.requiredSetup" : "extensions.card.possibleSetup")}</span>
          {/if}
          <span class="variant-name">{v.name}</span>
          <span class="variant-version">v{v.version}</span>
          {#if variantHealth && v.enabled}
            <span class="health-pill" class:health-pill-error={variantHealth.status === "error"}
              title={t("extensions.health.lastCheck", { time: healthTime(variantHealth) })}>
              {variantHealth.status === "ok" ? t("extensions.health.operational", { count: variantHealth.resultCount ?? 0 }) : (variantHealth.message ?? t("extensions.health.unknownIssue"))}
            </span>
          {/if}
          {#if v.installed && v.enabled && isHealthCheckLanguage(v.lang)}
            <button class="health-check-btn" disabled={healthScanRunning || checkingHealthIds.has(v.id)}
              onclick={(event) => { event.stopPropagation(); onCheckHealth(v); }}
              title={t("extensions.health.check")}>
              {#if checkingHealthIds.has(v.id)}<CircleNotch size={12} weight="light" class="anim-spin" />{:else}↻{/if}
            </button>
          {/if}
          {#if v.packageName !== primary.packageName}
            {#if v.needsUpdate}<span class="update-badge-small">↑</span>{/if}
            <div class="variant-actions">
              {#if working.has(v.id)}
                <CircleNotch size={14} weight="light" class="anim-spin" style="color:var(--text-faint)" />
              {:else if v.needsUpdate}
                <button class="action-btn" onclick={() => onMutate(v.id, "update")}>{t("common.update")}</button>
              {:else if v.installed}
                <button class="action-btn-dim" onclick={() => onMutate(v.id, "uninstall")}>{t("common.remove")}</button>
              {:else}
                <button class="action-btn" onclick={() => onMutate(v.id, "install")}>{t("common.install")}</button>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .group { display: flex; flex-direction: column; }
  .health-pill { display: inline-flex; align-items: center; max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 6px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); color: var(--text-faint); background: var(--bg-overlay); font-size: 9px; letter-spacing: 0; }
  .health-pill-error { color: var(--color-error); border-color: color-mix(in srgb, var(--color-error) 35%, var(--border-dim)); }
  .health-library-warning { color: var(--text-muted); font-size: 9px; }
  .credential-setup-pill { display: inline-flex; align-items: center; max-width: 150px; padding: 1px 6px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); color: var(--color-warning, #d6a45c); background: color-mix(in srgb, var(--color-warning, #d6a45c) 8%, var(--bg-base)); font-size: 9px; line-height: 1.45; white-space: nowrap; }
  .credential-setup-required { border-color: color-mix(in srgb, var(--color-warning, #d6a45c) 42%, var(--border-dim)); background: color-mix(in srgb, var(--color-warning, #d6a45c) 13%, var(--bg-base)); font-weight: var(--weight-semibold); }
  .credential-setup-action { display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-secondary); font-size: 9px; line-height: 1.45; white-space: nowrap; cursor: pointer; }
  .credential-setup-action:hover { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .health-check-btn { flex: 0 0 25px; width: 25px; height: 25px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-muted); font-size: 17px; line-height: 1; cursor: pointer; }
  .health-check-btn:disabled { opacity: .4; cursor: wait; }
  .health-check-btn:hover:not(:disabled) { color: var(--accent-fg); border-color: var(--accent-dim); }
  .row { display: flex; align-items: center; gap: var(--sp-3); padding: 8px var(--sp-3); border-radius: var(--radius-md); border: 1px solid transparent; transition: background var(--t-fast), border-color var(--t-fast); width: 100%; text-align: left; background: none; }
  .row:hover { background: var(--bg-raised); border-color: var(--border-dim); }
  .row-clickable { cursor: pointer; }
  :where(.row) :global(.icon) { width: 32px; height: 32px; border-radius: var(--radius-md); object-fit: cover; flex-shrink: 0; background: var(--bg-raised); }
  .info { flex: 1; display: flex; flex-direction: column; gap: 2px; overflow: hidden; min-width: 0; }
  .name { font-size: var(--text-base); font-weight: var(--weight-medium); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta { display: flex; align-items: center; gap: var(--sp-2); font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .lang-tag { background: var(--bg-overlay); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); padding: 1px 5px; font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-muted); letter-spacing: var(--tracking-wider); }
  .type-tag { display: inline-flex; align-items: center; justify-content: center; background: var(--bg-overlay); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); padding: 2px 4px; color: var(--text-faint); flex-shrink: 0; }
  .lib-badge { display: inline-flex; align-items: center; gap: 4px; font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); padding: 2px 7px; border-radius: var(--radius-sm); border: 1px solid var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); flex-shrink: 0; }
  .lib-badge-empty { border-color: var(--border-dim); background: var(--bg-overlay); color: var(--text-faint); }
  .update-badge-small { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--accent-fg); flex-shrink: 0; }
  .row-actions { display: flex; align-items: center; gap: var(--sp-1); flex-shrink: 0; }
  .action-btn { font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 4px 10px; border-radius: var(--radius-md); background: var(--accent-muted); color: var(--accent-fg); border: 1px solid var(--accent-dim); cursor: pointer; flex-shrink: 0; transition: filter var(--t-base); }
  .action-btn:hover { filter: brightness(1.1); }
  .action-btn-dim { font-family: var(--font-ui); font-size: var(--text-xs); letter-spacing: var(--tracking-wide); padding: 4px 10px; border-radius: var(--radius-md); background: none; color: var(--text-faint); border: 1px solid var(--border-dim); cursor: pointer; flex-shrink: 0; transition: color var(--t-base), border-color var(--t-base); }
  .action-btn-dim:hover { color: var(--color-error); border-color: var(--color-error); }
  .expand-btn { display: flex; align-items: center; gap: 3px; padding: 4px 6px; border-radius: var(--radius-sm); color: var(--text-faint); flex-shrink: 0; transition: color var(--t-base), background var(--t-base); }
  .expand-btn:hover { color: var(--text-muted); background: var(--bg-overlay); }
  .expand-count { font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide); }
  .variants { display: flex; flex-direction: column; gap: 1px; margin: 1px 0 2px calc(32px + var(--sp-3) + var(--sp-3)); padding-left: var(--sp-3); border-left: 1px solid var(--border-dim); }
  .variants-anim { animation: slideDown 0.18s cubic-bezier(0.16,1,0.3,1) both; }
  @keyframes slideDown { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
  .variant-row { display: flex; align-items: center; gap: var(--sp-2); padding: 5px var(--sp-2); border-radius: var(--radius-md); transition: background var(--t-fast); }
  .variant-row:hover { background: var(--bg-raised); }
  .variant-name { flex: 1; font-size: var(--text-sm); color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .variant-version { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); flex-shrink: 0; }
  .variant-actions { display: flex; align-items: center; gap: var(--sp-1); flex-shrink: 0; }
</style>