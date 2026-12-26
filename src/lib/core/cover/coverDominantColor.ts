const MAX_COVER_COLOR_ENTRIES = 128;
const colorCache = new Map<string, string | null>();
const pendingColors = new Map<string, Promise<string | null>>();

export function dominantColorFromPixels(data: ArrayLike<number>): string | null {
  let red = 0;
  let green = 0;
  let blue = 0;
  let totalWeight = 0;

  for (let index = 0; index + 3 < data.length; index += 4) {
    const alpha = data[index + 3] / 255;
    if (alpha < 0.35) continue;

    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const maximum = Math.max(r, g, b);
    const minimum = Math.min(r, g, b);
    const brightness = (r + g + b) / 3;
    if (brightness < 22 || brightness > 244) continue;

    const saturation = maximum === 0 ? 0 : (maximum - minimum) / maximum;
    const weight = alpha * (0.35 + saturation);
    red += r * weight;
    green += g * weight;
    blue += b * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return null;
  return `rgb(${Math.round(red / totalWeight)}, ${Math.round(green / totalWeight)}, ${Math.round(blue / totalWeight)})`;
}

function remember(key: string, color: string | null): void {
  colorCache.delete(key);
  colorCache.set(key, color);
  while (colorCache.size > MAX_COVER_COLOR_ENTRIES) {
    const oldest = colorCache.keys().next().value;
    if (oldest === undefined) break;
    colorCache.delete(oldest);
  }
}

function scheduleIdle(callback: () => void): void {
  const idleWindow = window as typeof window & {
    requestIdleCallback?: (handler: () => void, options?: { timeout?: number }) => number;
  };
  if (idleWindow.requestIdleCallback) {
    idleWindow.requestIdleCallback(callback, { timeout: 1200 });
  } else {
    window.setTimeout(callback, 500);
  }
}

/**
 * Samples a tiny 16×16 copy of an already-loaded cover during an idle slice.
 * Cross-origin canvas failures are intentionally ignored: the image itself
 * remains usable and the ambience falls back to the accent color.
 */
export function resolveCoverDominantColor(image: HTMLImageElement, key: string): Promise<string | null> {
  if (!key || typeof window === "undefined") return Promise.resolve(null);
  if (colorCache.has(key)) return Promise.resolve(colorCache.get(key) ?? null);
  const existing = pendingColors.get(key);
  if (existing) return existing;

  const pending = new Promise<string | null>((resolve) => {
    scheduleIdle(() => {
      void (async () => {
        try {
          await image.decode();
          if (!image.naturalWidth || !image.naturalHeight) {
            remember(key, null);
            resolve(null);
            return;
          }

          const canvas = document.createElement("canvas");
          canvas.width = 16;
          canvas.height = 16;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) {
            remember(key, null);
            resolve(null);
            return;
          }

          context.drawImage(image, 0, 0, 16, 16);
          const pixels = context.getImageData(0, 0, 16, 16).data;
          const color = dominantColorFromPixels(pixels);
          remember(key, color);
          resolve(color);
        } catch {
          // Tainted canvases, decode errors and unsupported image formats are non-fatal.
          remember(key, null);
          resolve(null);
        }
      })();
    });
  }).finally(() => {
    pendingColors.delete(key);
  });

  pendingColors.set(key, pending);
  return pending;
}

export function cachedCoverDominantColor(key: string): string | null {
  return key && colorCache.has(key) ? colorCache.get(key) ?? null : null;
}

export function clearCoverDominantColorCache(): void {
  colorCache.clear();
  pendingColors.clear();
}
