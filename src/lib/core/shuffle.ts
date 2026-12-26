/** Returns a shuffled copy, leaving the caller's source order untouched. */
export function shuffleCopy<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const sample = random();
    const target = Math.min(index, Math.max(0, Math.floor(sample * (index + 1))));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}
