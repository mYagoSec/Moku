/**
 * Publish the primary library data as soon as it is ready, then apply auxiliary
 * data without changing the promise contract for callers that await full loading.
 */
export async function publishPrimaryBeforeAuxiliary<TPrimary, TAuxiliary>(
  primaryRequest: Promise<TPrimary>,
  auxiliaryRequest: Promise<TAuxiliary>,
  publishPrimary: (value: TPrimary) => void,
  publishAuxiliary: (value: TAuxiliary) => void,
): Promise<void> {
  // Attach a rejection handler immediately so a fast auxiliary failure is handled
  // while the primary request is still pending.
  const settledAuxiliary = auxiliaryRequest.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );

  const primary = await primaryRequest;
  publishPrimary(primary);

  const auxiliary = await settledAuxiliary;
  if (!auxiliary.ok) throw auxiliary.error;
  publishAuxiliary(auxiliary.value);
}
