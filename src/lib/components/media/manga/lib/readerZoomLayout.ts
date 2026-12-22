/**
 * CSS zoom scales layout before painting, while the pan remains a composited translation.
 * Divide by zoom so the final on-screen translation stays equal to the requested pan.
 */
export function zoomPanOffset(pan: number, zoom: number): number {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return pan / safeZoom;
}
