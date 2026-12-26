<script lang="ts">
  import { onMount } from "svelte";
  import { Gear, X, PushPin, MagnifyingGlass, Check, CircleNotch } from "phosphor-svelte";
  import { t } from "#lib/i18n/index.svelte.ts";
  import type { Manga } from "#lib/types/manga.ts";
  import type { Folder, Extension } from "#lib/server-adapters/types.ts";
  import type { Source } from "#lib/types/extension.ts";
  import {
    HOME_HIGHLIGHT_PIN_LIMIT,
    HOME_HIGHLIGHT_SOURCES,
    normalizeHomeHighlightsSettings,
    type HomeHighlightSource,
    type HomeHighlightsSettings,
  } from "#lib/core/homeHighlights.ts";
  import { loadInstalledExtensions } from "#lib/state/installedExtensions.svelte.ts";
  import { toSource } from "#lib/components/browse/lib/searchFilter.ts";
  import { settingsState } from "#lib/state/settings.svelte.ts";
  import {
    filterSourcesByGlobalLanguages,
    normalizeGlobalSourceLanguageSettings,
    orderSourcesByGlobalLanguage,
  } from "#lib/components/browse/lib/sourceParticipation.ts";

  let {
    config,
    libraryManga,
    folders,
    onclose,
    onsave,
  }: {
    config: HomeHighlightsSettings;
    libraryManga: Manga[];
    folders: Folder[];
    onclose: () => void;
    onsave: (next: HomeHighlightsSettings) => void;
  } = $props();

  let draft = $state(normalizeHomeHighlightsSettings(config));
  let availableSources = $state<Source[]>([]);
  let sourceLoading = $state(true);
  let sourceError = $state(false);
  let pinQuery = $state("");
  let sourceQuery = $state("");

  const sourceOptions: { id: HomeHighlightSource; label: string }[] = [
    { id: "lastRead", label: t("home.settings.source.lastRead") },
    { id: "latestAdded", label: t("home.settings.source.latestAdded") },
    { id: "popularNow", label: t("home.settings.source.popularNow") },
    { id: "random", label: t("home.settings.source.random") },
    { id: "mostRead", label: t("home.settings.source.mostRead") },
    { id: "library", label: t("home.settings.source.library") },
  ];

  const pinCandidates = $derived(
    pinQuery.trim()
      ? libraryManga.filter((manga) =>
          !draft.pinnedMediaIds.includes(manga.id) &&
          manga.title.toLocaleLowerCase().includes(pinQuery.trim().toLocaleLowerCase())
        ).slice(0, 12)
      : [],
  );

  const pinnedManga = $derived(
    draft.pinnedMediaIds
      .map((id) => libraryManga.find((manga) => manga.id === id))
      .filter((manga): manga is Manga => !!manga),
  );

  const filteredSources = $derived(
    availableSources.filter((source) => {
      const query = sourceQuery.trim().toLocaleLowerCase();
      return !query || source.displayName.toLocaleLowerCase().includes(query) ||
        source.name.toLocaleLowerCase().includes(query);
    }),
  );

  onMount(() => {
    let active = true;
    loadInstalledExtensions()
      .then((extensions) => {
        if (!active) return;
        const languages = normalizeGlobalSourceLanguageSettings(
          settingsState.settings.enabledExtensionLangs,
          settingsState.settings.extensionLanguageOrder,
        );
        availableSources = orderSourcesByGlobalLanguage(
          filterSourcesByGlobalLanguages(
            extensions
              .filter((extension) => extension.contentType !== "ANIME")
              .map((extension) => toSource(extension)),
            languages.enabledExtensionLangs,
          ),
          languages.extensionLanguageOrder,
        );
        sourceError = false;
      })
      .catch(() => { if (active) sourceError = true; })
      .finally(() => { if (active) sourceLoading = false; });
    return () => { active = false; };
  });

  function toggleFeed(source: HomeHighlightSource, enabled: boolean) {
    const next = enabled
      ? [...draft.enabledSources, source]
      : draft.enabledSources.filter((item) => item !== source);
    draft = normalizeHomeHighlightsSettings({ ...draft, enabledSources: next });
  }

  function togglePopularSource(sourceId: string, enabled: boolean) {
    const next = enabled
      ? [...draft.popularSourceIds, sourceId]
      : draft.popularSourceIds.filter((id) => id !== sourceId);
    draft = normalizeHomeHighlightsSettings({ ...draft, popularSourceIds: next });
  }

  function selectAllPopularSources(enabled: boolean) {
    draft = normalizeHomeHighlightsSettings({
      ...draft,
      popularSourceIds: enabled ? availableSources.map((source) => source.id) : [],
    });
  }

  function addPin(manga: Manga) {
    if (draft.pinnedMediaIds.length >= HOME_HIGHLIGHT_PIN_LIMIT) return;
    draft = normalizeHomeHighlightsSettings({
      ...draft,
      pinnedMediaIds: [...draft.pinnedMediaIds, manga.id],
    });
    pinQuery = "";
  }

  function removePin(mediaId: string) {
    draft = normalizeHomeHighlightsSettings({
      ...draft,
      pinnedMediaIds: draft.pinnedMediaIds.filter((id) => id !== mediaId),
    });
  }

  function save() {
    onsave(normalizeHomeHighlightsSettings(draft));
  }

  function folderChanged(value: string) {
    draft = normalizeHomeHighlightsSettings({ ...draft, libraryFolderId: value || null });
  }
</script>

<div
  class="home-settings-backdrop"
  role="presentation"
  onclick={(event) => { if (event.target === event.currentTarget) onclose(); }}
  onkeydown={(event) => { if (event.key === "Escape") onclose(); }}
>
  <section class="home-settings" role="dialog" aria-modal="true" aria-label={t("home.settings.title")}>
    <header class="settings-header">
      <div class="settings-heading">
        <span class="settings-icon"><Gear size={16} weight="regular" /></span>
        <div>
          <h2>{t("home.settings.title")}</h2>
          <p>{t("home.settings.description")}</p>
        </div>
      </div>
      <button class="close-button" type="button" aria-label={t("common.close")} onclick={onclose}>
        <X size={16} />
      </button>
    </header>

    <div class="settings-body">
      <section class="settings-section">
        <div class="section-heading">
          <h3>{t("home.settings.itemLimit")}</h3>
          <select value={String(draft.itemLimit)} onchange={(event) => {
            draft = normalizeHomeHighlightsSettings({ ...draft, itemLimit: Number(event.currentTarget.value) });
          }}>
            {#each Array.from({ length: 10 }, (_, index) => index + 1) as count}
              <option value={String(count)}>{count}</option>
            {/each}
          </select>
        </div>
        <p class="section-hint">{t("home.settings.itemLimitHint")}</p>
      </section>

      <section class="settings-section">
        <h3>{t("home.settings.sources")}</h3>
        <div class="feed-grid">
          {#each sourceOptions as option}
            <label class="check-row">
              <input
                type="checkbox"
                checked={draft.enabledSources.includes(option.id)}
                onchange={(event) => toggleFeed(option.id, event.currentTarget.checked)}
              />
              <span>{option.label}</span>
            </label>
          {/each}
        </div>

        {#if draft.enabledSources.includes("library")}
          <label class="field-label" for="home-library-folder">{t("home.settings.libraryFolder")}</label>
          <select
            id="home-library-folder"
            class="wide-select"
            value={draft.libraryFolderId ?? ""}
            onchange={(event) => folderChanged(event.currentTarget.value)}
          >
            <option value="">{t("home.settings.allLibrary")}</option>
            {#each folders as folder (folder.id)}
              <option value={folder.id}>{folder.name}</option>
            {/each}
          </select>
        {/if}

        {#if draft.enabledSources.includes("popularNow")}
          <div class="popular-source-heading">
            <div>
              <h4>{t("home.settings.popularSources")}</h4>
              <span>{t("home.settings.popularSelected", { count: draft.popularSourceIds.length })}</span>
            </div>
            <div class="source-actions">
              <button type="button" onclick={() => selectAllPopularSources(true)}>{t("home.settings.selectAll")}</button>
              <button type="button" onclick={() => selectAllPopularSources(false)}>{t("home.settings.selectNone")}</button>
            </div>
          </div>
          <input
            class="text-input source-search"
            type="search"
            bind:value={sourceQuery}
            placeholder={t("home.settings.searchSources")}
          />
          {#if sourceLoading}
            <div class="inline-state"><CircleNotch size={14} class="spin" />{t("home.settings.loadingSources")}</div>
          {:else if sourceError}
            <div class="inline-state">{t("home.settings.sourcesFailed")}</div>
          {:else if availableSources.length === 0}
            <div class="inline-state">{t("home.settings.noSources")}</div>
          {:else}
            <div class="source-list">
              {#each filteredSources as source (source.id)}
                <label class="source-row">
                  <input
                    type="checkbox"
                    checked={draft.popularSourceIds.includes(source.id)}
                    onchange={(event) => togglePopularSource(source.id, event.currentTarget.checked)}
                  />
                  {#if source.iconUrl}<img src={source.iconUrl} alt="" />{/if}
                  <span class="source-name">{source.displayName}</span>
                  <span class="source-language">{source.lang}</span>
                </label>
              {/each}
            </div>
          {/if}
        {/if}
      </section>

      <section class="settings-section">
        <div class="section-heading">
          <h3>{t("home.settings.pins")}</h3>
          <span class="count-label">{draft.pinnedMediaIds.length}/{HOME_HIGHLIGHT_PIN_LIMIT}</span>
        </div>
        <p class="section-hint">{t("home.settings.pinsHint")}</p>
        {#if pinnedManga.length > 0}
          <div class="pin-list">
            {#each draft.pinnedMediaIds as id, index (id)}
              {@const manga = libraryManga.find((item) => item.id === id)}
              <div class="pin-row">
                <span class="pin-index">{index + 1}</span>
                <span class="pin-title">{manga?.title ?? id}</span>
                <button type="button" class="remove-pin" aria-label={t("home.settings.removePin")} onclick={() => removePin(id)}>
                  <X size={13} />
                </button>
              </div>
            {/each}
          </div>
        {/if}
        {#if draft.pinnedMediaIds.length < HOME_HIGHLIGHT_PIN_LIMIT}
          <input
            class="text-input"
            type="search"
            bind:value={pinQuery}
            placeholder={t("home.settings.searchLibrary")}
          />
          {#if pinCandidates.length > 0}
            <div class="pin-candidates">
              {#each pinCandidates as manga (manga.id)}
                <button type="button" class="candidate-row" onclick={() => addPin(manga)}>
                  <span>{manga.title}</span>
                  <PushPin size={13} />
                </button>
              {/each}
            </div>
          {:else if pinQuery.trim()}
            <div class="inline-state">{t("home.settings.noPinResults")}</div>
          {/if}
        {:else}
          <div class="inline-state">{t("home.settings.pinLimitReached")}</div>
        {/if}
      </section>

      <section class="settings-section settings-grid">
        <div>
          <label class="field-label" for="home-rotation">{t("home.settings.rotation")}</label>
          <select id="home-rotation" class="wide-select" value={String(draft.rotationIntervalSeconds)} onchange={(event) => {
            draft = normalizeHomeHighlightsSettings({ ...draft, rotationIntervalSeconds: Number(event.currentTarget.value) });
          }}>
            <option value="0">{t("home.settings.rotationOff")}</option>
            <option value="5">5 {t("home.settings.seconds")}</option>
            <option value="8">8 {t("home.settings.seconds")}</option>
            <option value="10">10 {t("home.settings.seconds")}</option>
            <option value="15">15 {t("home.settings.seconds")}</option>
            <option value="30">30 {t("home.settings.seconds")}</option>
          </select>
        </div>
        <div>
          <label class="field-label" for="home-ambience">{t("home.settings.ambience")}</label>
          <select id="home-ambience" class="wide-select" value={draft.ambienceMode} onchange={(event) => {
            draft = normalizeHomeHighlightsSettings({ ...draft, ambienceMode: event.currentTarget.value });
          }}>
            <option value="off">{t("home.settings.ambienceOff")}</option>
            <option value="home">{t("home.settings.ambienceHome")}</option>
            <option value="home-preview">{t("home.settings.ambienceHomePreview")}</option>
            <option value="all-title-pages">{t("home.settings.ambienceAllTitlePages")}</option>
          </select>
        </div>
      </section>
    </div>

    <footer class="settings-footer">
      <button type="button" class="secondary-button" onclick={onclose}>{t("common.cancel")}</button>
      <button type="button" class="primary-button" onclick={save}>{t("common.save")}</button>
    </footer>
  </section>
</div>

<style>
  .home-settings-backdrop {
    position: fixed; inset: 0; z-index: var(--z-modal);
    display: flex; align-items: center; justify-content: center;
    padding: 24px; background: rgba(0,0,0,0.68);
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  }
  .home-settings {
    width: min(640px, 100%); max-height: min(88vh, 900px);
    display: flex; flex-direction: column; overflow: hidden;
    background: var(--bg-surface); border: 1px solid var(--border-base);
    border-radius: var(--radius-xl); box-shadow: 0 24px 70px rgba(0,0,0,0.62);
  }
  .settings-header {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
    padding: 20px 22px 16px; border-bottom: 1px solid var(--border-dim); flex-shrink: 0;
  }
  .settings-heading { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
  .settings-icon { display: flex; color: var(--accent-fg); padding-top: 2px; }
  .settings-heading h2 { margin: 0; font-size: var(--text-base); color: var(--text-primary); font-weight: var(--weight-semibold); }
  .settings-heading p { margin: 4px 0 0; color: var(--text-muted); font-size: var(--text-xs); line-height: 1.5; }
  .close-button {
    display: flex; align-items: center; justify-content: center; width: 28px; height: 28px;
    flex: 0 0 auto; border: none; border-radius: var(--radius-sm); color: var(--text-muted);
    background: transparent; cursor: pointer;
  }
  .close-button:hover { background: var(--bg-raised); color: var(--text-primary); }
  .settings-body { padding: 8px 22px 18px; overflow-y: auto; min-height: 0; }
  .settings-section { padding: 16px 0; border-bottom: 1px solid var(--border-dim); }
  .settings-section:last-child { border-bottom: none; }
  .settings-section h3 { margin: 0; font-size: var(--text-sm); color: var(--text-primary); font-weight: var(--weight-medium); }
  .section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .section-hint { margin: 5px 0 12px; color: var(--text-muted); font-size: var(--text-xs); line-height: 1.5; }
  .count-label { color: var(--text-muted); font-size: var(--text-xs); font-variant-numeric: tabular-nums; }
  .feed-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px 16px; margin-top: 12px; }
  .check-row, .source-row { display: flex; align-items: center; gap: 9px; color: var(--text-secondary); font-size: var(--text-sm); min-width: 0; }
  input[type="checkbox"] { accent-color: var(--accent); flex: 0 0 auto; }
  .field-label { display: block; color: var(--text-muted); font-size: var(--text-xs); margin: 13px 0 6px; }
  .wide-select, .section-heading select, .text-input {
    color: var(--text-primary); background: var(--bg-raised); border: 1px solid var(--border-base);
    border-radius: var(--radius-md); padding: 8px 10px; font-size: var(--text-sm); outline: none;
  }
  .wide-select { width: 100%; }
  .text-input { width: 100%; margin-top: 10px; }
  .wide-select:focus, .text-input:focus, .section-heading select:focus { border-color: var(--border-focus); }
  .popular-source-heading { display: flex; justify-content: space-between; align-items: end; gap: 12px; margin-top: 18px; }
  .popular-source-heading h4 { margin: 0; color: var(--text-secondary); font-size: var(--text-xs); font-weight: var(--weight-medium); }
  .popular-source-heading span { color: var(--text-faint); font-size: 10px; }
  .source-actions { display: flex; gap: 8px; flex-shrink: 0; }
  .source-actions button { color: var(--accent-fg); background: none; border: none; font-size: 10px; cursor: pointer; padding: 3px; }
  .source-list, .pin-candidates, .pin-list {
    display: flex; flex-direction: column; gap: 2px; max-height: 180px; overflow: auto;
    margin-top: 8px; padding: 4px; border: 1px solid var(--border-dim); border-radius: var(--radius-md);
  }
  .source-row, .candidate-row, .pin-row { display: flex; align-items: center; gap: 9px; padding: 7px 8px; border-radius: var(--radius-sm); }
  .source-row:hover, .candidate-row:hover { background: var(--bg-subtle); }
  .source-row img { width: 18px; height: 18px; object-fit: contain; border-radius: 4px; flex: 0 0 auto; }
  .source-name, .candidate-row span, .pin-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .source-name { flex: 1; }
  .source-language { color: var(--text-faint); font-size: 10px; text-transform: uppercase; }
  .inline-state { display: flex; align-items: center; gap: 7px; color: var(--text-muted); font-size: var(--text-xs); padding: 10px 4px; }
  .pin-list { max-height: 156px; }
  .pin-row { min-height: 32px; }
  .pin-index { color: var(--text-faint); font-size: 10px; width: 15px; flex: 0 0 auto; }
  .pin-title { flex: 1; color: var(--text-secondary); font-size: var(--text-xs); }
  .remove-pin { border: 0; background: none; color: var(--text-muted); cursor: pointer; padding: 3px; }
  .remove-pin:hover { color: var(--color-error); }
  .candidate-row { display: flex; justify-content: space-between; width: 100%; border: 0; background: none; color: var(--text-secondary); text-align: left; font-size: var(--text-xs); cursor: pointer; }
  .candidate-row svg { flex: 0 0 auto; color: var(--accent-fg); }
  .settings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
  .settings-footer { display: flex; justify-content: flex-end; gap: 9px; padding: 14px 22px; border-top: 1px solid var(--border-dim); flex-shrink: 0; }
  .settings-footer button { padding: 8px 16px; border-radius: var(--radius-md); font-size: var(--text-xs); cursor: pointer; }
  .secondary-button { border: 1px solid var(--border-base); background: var(--bg-raised); color: var(--text-secondary); }
  .primary-button { border: 1px solid var(--accent-dim); background: var(--accent-muted); color: var(--accent-fg); }
  .primary-button:hover { filter: brightness(1.15); }
  .spin { animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (max-width: 560px) {
    .home-settings-backdrop { padding: 10px; }
    .feed-grid, .settings-grid { grid-template-columns: 1fr; }
    .settings-header, .settings-body, .settings-footer { padding-left: 15px; padding-right: 15px; }
  }
</style>
