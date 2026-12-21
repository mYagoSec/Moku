<script lang="ts">
  import { seriesState } from "#lib/state/series.svelte.ts";
  import { t } from "#lib/i18n/index.svelte.ts";
  import MangaReader from "#lib/components/media/manga/MangaReader.svelte";
  import NovelReader from "#lib/components/media/novel/NovelReader.svelte";

  const contentType = $derived(seriesState.activeManga?.contentType ?? "MANGA");
</script>

{#if contentType === "NOVEL"}
  <NovelReader />
{:else if contentType === "MANGA"}
  <MangaReader />
{:else}
  <div class="media-disabled" role="status">{t("media.animeDisabled")}</div>
{/if}

<style>
  .media-disabled {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 24px;
    color: var(--text-secondary);
    text-align: center;
  }
</style>
