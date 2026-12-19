/** Return the next enabled menu index, wrapping at either end. */
export function nextMenuItemIndex(
  currentIndex: number,
  enabledIndexes: readonly number[],
  direction: -1 | 1,
): number {
  if (enabledIndexes.length === 0) return -1;
  const currentPosition = enabledIndexes.indexOf(currentIndex);
  if (currentPosition < 0) return direction === 1
    ? enabledIndexes[0]
    : enabledIndexes[enabledIndexes.length - 1];
  const nextPosition = (currentPosition + direction + enabledIndexes.length) % enabledIndexes.length;
  return enabledIndexes[nextPosition];
}
