<script lang="ts">
  import {
    cachedCoverDominantColor,
    resolveCoverDominantColor,
  } from "#lib/core/cover/coverDominantColor.ts";

  type Variant = "home" | "preview" | "title";

  let {
    src,
    mediaId,
    variant = "home",
    active = true,
  }: {
    src: string | null | undefined;
    mediaId: string | null | undefined;
    variant?: Variant;
    active?: boolean;
  } = $props();

  let dominantColor = $state<string | null>(null);
  let imageElement: HTMLImageElement | null = $state(null);

  const cacheKey = $derived(src && mediaId ? `${mediaId}\u001f${src}` : "");

  $effect(() => {
    const key = cacheKey;
    dominantColor = active && key ? cachedCoverDominantColor(key) : null;
    if (!active || !key || !imageElement?.complete || !imageElement.naturalWidth) return;

    const image = imageElement;
    void resolveCoverDominantColor(image, key).then((color) => {
      if (active && cacheKey === key) dominantColor = color;
    });
  });

  function handleImageLoad(event: Event) {
    const image = event.currentTarget as HTMLImageElement;
    imageElement = image;
    const key = cacheKey;
    if (!active || !key) return;
    const cached = cachedCoverDominantColor(key);
    if (cached) {
      dominantColor = cached;
      return;
    }
    void resolveCoverDominantColor(image, key).then((color) => {
      if (active && cacheKey === key) dominantColor = color;
    });
  }
</script>

{#if active && src}
  <div
    class="cover-ambience"
    class:home={variant === "home"}
    class:preview={variant === "preview"}
    class:title-page={variant === "title"}
    style={`--cover-ambience-dominant: ${dominantColor ?? "var(--accent)"}`}
    aria-hidden="true"
  >
    <img bind:this={imageElement} src={src} alt="" loading="eager" decoding="async" onload={handleImageLoad} draggable="false" />
  </div>
{/if}

<style>
  .cover-ambience {
    position: absolute;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
    background: var(--cover-ambience-dominant, var(--accent));
    isolation: isolate;
  }

  .cover-ambience img {
    position: absolute;
    inset: -24px;
    width: calc(100% + 48px);
    height: calc(100% + 48px);
    object-fit: cover;
    object-position: center 25%;
    filter: blur(26px) saturate(1.8) brightness(0.42);
    transform: scale(1.08);
    opacity: 0.82;
    animation: cover-ambience-in 420ms ease both;
  }

  .cover-ambience::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  @keyframes cover-ambience-in {
    from { opacity: 0; }
    to { opacity: 0.82; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cover-ambience img { animation: none; }
  }

  .cover-ambience.home { inset: -14px; }
  .cover-ambience.home::after {
    background: linear-gradient(110deg, rgba(0,0,0,0.04) 0%, rgba(0,0,0,0.44) 100%);
  }

  .cover-ambience.preview {
    inset: 0 0 auto;
    height: min(290px, 58%);
    opacity: 0.72;
  }
  .cover-ambience.preview::after {
    background: linear-gradient(to bottom, rgba(0,0,0,0.08) 0%, var(--bg-surface) 100%);
  }

  .cover-ambience.title-page {
    inset: 0 0 auto;
    height: min(420px, 68%);
    opacity: 0.62;
  }
  .cover-ambience.title-page::after {
    background: linear-gradient(to bottom, rgba(0,0,0,0.08) 0%, var(--bg-base) 100%);
  }
</style>
