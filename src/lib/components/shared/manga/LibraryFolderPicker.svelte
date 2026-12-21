<script lang="ts">
  import { onMount } from "svelte";
  import { CircleNotch, Folder, Plus, X } from "phosphor-svelte";
  import ModalBlur from "#lib/components/shared/ui/ModalBlur.svelte";
  import type { Folder as LibraryFolder } from "#lib/server-adapters/types.ts";
  import { libraryState, loadLibraryFolders, createFolder, setInFolder, setInLibrary, foldersOf } from "#lib/state/library.svelte.ts";
  import { errorMessage } from "#lib/core/runBulk.ts";
  import { t } from "#lib/i18n/index.svelte.ts";

  interface Props {
    mediaId: string;
    title: string;
    inLibrary?: boolean;
    onClose: () => void;
    onAdded: (folder: LibraryFolder) => void;
    onRemovedFromLibrary?: () => void;
  }

  let { mediaId, title, inLibrary = false, onClose, onAdded, onRemovedFromLibrary }: Props = $props();
  let dialog: HTMLDivElement | undefined = $state();
  let loading = $state(!libraryState.foldersLoaded);
  let busy = $state(false);
  let creating = $state(false);
  let folderLoadFailed = $state(false);
  let newFolderName = $state("");
  let error: string | null = $state(null);
  let confirmation: { kind: "folder"; folder: LibraryFolder } | { kind: "library" } | null = $state(null);

  const selectedFolderIds = $derived(new Set(foldersOf(mediaId).map(folder => folder.id)));
  const savedInLibrary = $derived(libraryState.membership[mediaId] ?? inLibrary);

  async function loadFolders() {
    if (libraryState.foldersLoaded) {
      loading = false;
      folderLoadFailed = false;
      return;
    }
    loading = true;
    folderLoadFailed = false;
    error = null;
    try {
      await loadLibraryFolders();
    } catch (cause) {
      folderLoadFailed = true;
      error = errorMessage(cause);
    } finally {
      loading = false;
    }
  }

  async function addToFolder(folder: LibraryFolder) {
    if (busy) return;
    if (selectedFolderIds.has(folder.id)) {
      confirmation = { kind: "folder", folder };
      return;
    }
    busy = true;
    error = null;
    try {
      await setInFolder(mediaId, folder.id, true);
      onAdded(folder);
    } catch (cause) {
      error = errorMessage(cause);
    } finally {
      busy = false;
    }
  }

  async function createAndAdd() {
    const name = newFolderName.trim();
    if (!name || busy) return;
    busy = true;
    error = null;
    try {
      const folder = await createFolder(name);
      newFolderName = "";
      creating = false;
      await setInFolder(mediaId, folder.id, true);
      onAdded(folder);
    } catch (cause) {
      error = errorMessage(cause);
    } finally {
      busy = false;
    }
  }

  async function confirmRemoval() {
    const action = confirmation;
    if (!action || busy) return;
    busy = true;
    error = null;
    try {
      if (action.kind === "folder") {
        await setInFolder(mediaId, action.folder.id, false);
        confirmation = null;
      } else {
        await setInLibrary(mediaId, false);
        confirmation = null;
        onRemovedFromLibrary?.();
        onClose();
      }
    } catch (cause) {
      error = errorMessage(cause);
    } finally {
      busy = false;
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (busy) return;
      if (confirmation) {
        confirmation = null;
        return;
      }
      onClose();
      return;
    }
    if (event.key !== "Tab" || !dialog) return;
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)"));
    if (controls.length === 0) {
      event.preventDefault();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  onMount(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.addEventListener("keydown", onKeyDown);
    dialog?.focus();
    void loadFolders();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  });
</script>

<ModalBlur blur={4} dim={0.72} />
<div
  class="folder-picker-backdrop"
  role="presentation"
  onpointerdown={(event) => {
    if (event.target === event.currentTarget && !busy) {
      if (confirmation) confirmation = null;
      else onClose();
    }
  }}
>
  <div
    class="folder-picker"
    role="dialog"
    aria-modal="true"
    aria-label={t("shared.preview.folderManagerTitle")}
    tabindex="-1"
    bind:this={dialog}
  >
    <header class="picker-header">
      <div class="picker-heading">
        <h2>{t("shared.preview.folderManagerTitle")}</h2>
        <p>{title}</p>
      </div>
      <button class="picker-close" type="button" aria-label={t("shared.preview.closeLabel")} onclick={onClose} disabled={busy}>
        <X size={16} weight="light" />
      </button>
    </header>

    <div class="picker-body">
      <p class="picker-hint">{t("shared.preview.folderManagerHint")}</p>
      {#if loading}
        <div class="picker-state"><CircleNotch size={16} class="anim-spin" /><span>{t("common.loading")}</span></div>
      {:else if libraryState.folders.length > 0}
        <div class="picker-list">
          {#each libraryState.folders as folder (folder.id)}
            {@const isIn = selectedFolderIds.has(folder.id)}
            <button class="picker-folder" class:picker-folder-on={isIn} type="button" onclick={() => void addToFolder(folder)} disabled={busy}>
              <Folder size={15} weight={isIn ? "fill" : "light"} />
              <span>{folder.name}</span>
              <span class="picker-check" aria-label={isIn ? t("common.on") : t("common.off")}>{isIn ? "✓" : "+"}</span>
            </button>
          {/each}
        </div>
      {:else if !creating}
        <p class="picker-empty">{t("series.actions.noFolders")}</p>
      {/if}

      {#if error}<p class="picker-error" role="alert">{error}</p>{/if}

      {#if !loading}
        {#if creating}
          <div class="picker-create-row">
            <input
              bind:value={newFolderName}
              class="picker-input"
              placeholder={t("series.actions.folderNamePlaceholder")}
              aria-label={t("series.actions.folderNamePlaceholder")}
              disabled={busy}
              onkeydown={(event) => {
                if (event.key === "Enter") void createAndAdd();
                if (event.key === "Escape" && !busy) { creating = false; newFolderName = ""; }
              }}
            />
            <button class="picker-create" type="button" onclick={() => void createAndAdd()} disabled={busy || !newFolderName.trim()}>
              {#if busy}<CircleNotch size={13} class="anim-spin" />{:else}<Plus size={13} />{/if}
              {t("common.add")}
            </button>
          </div>
        {:else}
          <button class="picker-new-folder" type="button" onclick={() => { creating = true; folderLoadFailed = false; }} disabled={busy}>
            <Plus size={14} />{t("series.actions.newFolder")}
          </button>
        {/if}
      {/if}

      {#if savedInLibrary}
        <button class="picker-remove-library" type="button" onclick={() => confirmation = { kind: "library" }} disabled={busy}>
          {t("shared.preview.removeFromLibrary")}
        </button>
      {/if}
      {#if folderLoadFailed}
        <button class="picker-retry" type="button" onclick={() => void loadFolders()} disabled={busy}>{t("common.retry")}</button>
      {/if}
    </div>

    {#if confirmation}
      <div class="picker-confirm-backdrop">
        <section class="picker-confirm" role="alertdialog" aria-modal="true">
          <h3>{confirmation.kind === "folder" ? t("shared.preview.confirmRemoveFolderTitle") : t("shared.preview.confirmRemoveLibraryTitle")}</h3>
          <p>{confirmation.kind === "folder"
            ? t("shared.preview.confirmRemoveFolderBody", { title, folder: confirmation.folder.name })
            : t("shared.preview.confirmRemoveLibraryBody", { title, folders: foldersOf(mediaId).map(folder => folder.name).join(", ") || t("common.none") })}</p>
          <div class="picker-confirm-actions">
            <button type="button" onclick={() => confirmation = null} disabled={busy}>{t("common.cancel")}</button>
            <button class="picker-confirm-remove" type="button" onclick={() => void confirmRemoval()} disabled={busy}>
              {#if busy}<CircleNotch size={13} class="anim-spin" />{:else}{t("common.remove")}{/if}
            </button>
          </div>
        </section>
      </div>
    {/if}
  </div>
</div>

<style>
  .folder-picker-backdrop {
    position: fixed; inset: 0; z-index: var(--z-modal);
    display: flex; align-items: center; justify-content: center; padding: 20px;
  }
  .folder-picker {
    position: relative; width: min(420px, calc(100vw - 32px));
    max-height: min(560px, calc(100vh - 40px));
    display: flex; flex-direction: column; overflow: hidden;
    border: 1px solid var(--border-base); border-radius: var(--radius-xl);
    background: var(--bg-surface); box-shadow: 0 12px 48px rgba(0,0,0,.55);
    animation: scaleIn .14s ease both; outline: none;
  }
  .picker-header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-4) var(--sp-5); border-bottom: 1px solid var(--border-dim); }
  .picker-heading { min-width: 0; }
  .picker-heading h2 { margin: 0; color: var(--text-primary); font-size: var(--text-sm); font-weight: var(--weight-semibold); }
  .picker-heading p { margin: 4px 0 0; color: var(--text-muted); font-size: var(--text-xs); overflow-wrap: anywhere; }
  .picker-close { width: 28px; height: 28px; flex: 0 0 auto; display: grid; place-items: center; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: transparent; color: var(--text-muted); cursor: pointer; }
  .picker-close:hover:not(:disabled) { color: var(--text-primary); background: var(--bg-raised); }
  .picker-close:disabled { opacity: .5; cursor: default; }
  .picker-body { display: flex; flex-direction: column; gap: var(--sp-2); min-height: 0; overflow-y: auto; padding: var(--sp-4) var(--sp-5); }
  .picker-hint,.picker-empty,.picker-state { margin: 0; color: var(--text-muted); font-size: var(--text-xs); line-height: 1.45; }
  .picker-state { display: flex; align-items: center; gap: var(--sp-2); }
  .picker-list { display: flex; flex-direction: column; gap: 4px; }
  .picker-folder { display: flex; align-items: center; gap: var(--sp-3); width: 100%; min-height: 38px; padding: 7px 10px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: var(--bg-raised); color: var(--text-secondary); font-family: var(--font-ui); font-size: var(--text-sm); text-align: left; cursor: pointer; }
  .picker-folder span:nth-child(2) { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .picker-folder:hover:not(:disabled) { border-color: var(--accent-dim); background: var(--accent-muted); }
  .picker-folder-on { color: var(--accent-fg); border-color: var(--accent-dim); background: var(--accent-muted); }
  .picker-check { width: 18px; text-align: center; color: var(--text-faint); font-size: var(--text-sm); }
  .picker-folder-on .picker-check { color: var(--accent-fg); }
  .picker-folder:disabled { opacity: .6; cursor: default; }
  .picker-new-folder { display: flex; align-items: center; gap: var(--sp-2); align-self: flex-start; padding: 7px 2px; border: 0; background: transparent; color: var(--accent-fg); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .picker-create-row { display: flex; align-items: center; gap: var(--sp-2); }
  .picker-input { flex: 1; min-width: 0; padding: 8px 10px; border: 1px solid var(--border-strong); border-radius: var(--radius-md); background: var(--bg-overlay); color: var(--text-primary); font: inherit; outline: none; }
  .picker-input:focus { border-color: var(--border-focus); }
  .picker-create,.picker-retry { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 6px 10px; border: 1px solid var(--border-strong); border-radius: var(--radius-md); background: transparent; color: var(--text-secondary); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .picker-create:hover:not(:disabled),.picker-retry:hover:not(:disabled) { color: var(--accent-fg); border-color: var(--accent); }
  .picker-create:disabled,.picker-retry:disabled { opacity: .45; cursor: default; }
  .picker-remove-library { align-self: flex-start; margin-top: var(--sp-2); padding: 7px 0; border: 0; background: transparent; color: var(--color-error); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .picker-remove-library:hover { text-decoration: underline; }
  .picker-error { margin: 0; color: var(--color-error); font-size: var(--text-xs); overflow-wrap: anywhere; }
  .picker-retry { align-self: flex-start; }
  .picker-confirm-backdrop { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; padding: var(--sp-4); background: rgba(0,0,0,.5); }
  .picker-confirm { width: min(340px,100%); padding: var(--sp-4); border: 1px solid var(--border-base); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: 0 12px 36px rgba(0,0,0,.45); }
  .picker-confirm h3 { margin: 0 0 var(--sp-2); color: var(--text-primary); font-size: var(--text-sm); font-weight: var(--weight-semibold); }
  .picker-confirm p { margin: 0; color: var(--text-muted); font-size: var(--text-xs); line-height: 1.5; overflow-wrap: anywhere; }
  .picker-confirm-actions { display: flex; justify-content: flex-end; gap: var(--sp-2); margin-top: var(--sp-4); }
  .picker-confirm-actions button { padding: 6px 10px; border: 1px solid var(--border-dim); border-radius: var(--radius-md); background: transparent; color: var(--text-secondary); font-family: var(--font-ui); font-size: var(--text-xs); cursor: pointer; }
  .picker-confirm-actions .picker-confirm-remove { color: var(--color-error); border-color: var(--color-error); }
</style>