/**
 * Publish the primary library data as soon as it is ready, then start and apply
 * auxiliary data. The factory keeps secondary requests from competing with the
 * primary database read.
 */
export async function publishPrimaryBeforeAuxiliary<TPrimary, TAuxiliary>(
  primaryRequest: Promise<TPrimary>,
  loadAuxiliary: () => Promise<TAuxiliary>,
  publishPrimary: (value: TPrimary) => void | boolean,
  publishAuxiliary: (value: TAuxiliary) => void,
): Promise<void> {
  const primary = await primaryRequest;
  // A false return means the request became stale while in flight. Do not
  // start its auxiliary work after a server switch or library reset.
  if (publishPrimary(primary) === false) return;

  const auxiliary = await loadAuxiliary();
  publishAuxiliary(auxiliary);
}
