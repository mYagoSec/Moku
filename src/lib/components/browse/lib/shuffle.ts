export function shuffleItems<T>(
  items: readonly T[],
  random: () => number = Math.random,
): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const value = random();
    const sample = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
    const target = Math.min(index, Math.floor(sample * (index + 1)));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}
