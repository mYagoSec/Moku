/**
 * Publish the primary library data as soon as it is ready, then start and apply
 * auxiliary data. The factory keeps secondary requests from competing with the
 * primary database read.
 */
export async function publishPrimaryBeforeAuxiliary<TPrimary, TAuxiliary>(
  primaryRequest: Promise<TPrimary>,
  loadAuxiliary: () => Promise<TAuxiliary>,
  publishPrimary: (value: TPrimary) => void,
  publishAuxiliary: (value: TAuxiliary) => void,
): Promise<void> {
  const primary = await primaryRequest;
  publishPrimary(primary);

  const auxiliary = await loadAuxiliary();
  publishAuxiliary(auxiliary);
}
