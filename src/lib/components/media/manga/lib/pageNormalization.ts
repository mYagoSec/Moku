export function medianPortraitAspect(aspects: readonly number[], minimumSamples = 3): number | null {
  const valid = aspects.filter((aspect) => Number.isFinite(aspect) && aspect > 0 && aspect <= 1).sort((a, b) => a - b);
  if (valid.length < minimumSamples) return null;
  const middle = Math.floor(valid.length / 2);
  return valid.length % 2 === 0 ? (valid[middle - 1] + valid[middle]) / 2 : valid[middle];
}

export function shouldNormalizePortraitAspect(aspect: number, target: number, maxRelativeDifference = 0.12): boolean {
  if (!Number.isFinite(aspect) || !Number.isFinite(target) || aspect <= 0 || target <= 0 || aspect > 1 || target > 1) return false;
  return Math.abs(aspect - target) / target <= maxRelativeDifference;
}
