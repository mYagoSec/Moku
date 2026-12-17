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


/** Preserve an existing shuffle order while adding newly loaded, unique IDs. */
export function reconcileShuffledOrder(
  currentOrder: readonly string[],
  availableIds: readonly string[],
  random: () => number = Math.random,
): string[] {
  const available = new Set(availableIds);
  const current: string[] = [];
  const existing = new Set<string>();
  for (const id of currentOrder) {
    if (!available.has(id) || existing.has(id)) continue;
    existing.add(id);
    current.push(id);
  }

  const added: string[] = [];
  for (const id of availableIds) {
    if (existing.has(id)) continue;
    existing.add(id);
    added.push(id);
  }
  return [...current, ...shuffleItems(added, random)];
}
