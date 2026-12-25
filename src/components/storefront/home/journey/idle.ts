/** Waits for a moment in which the page stands still, but never long, and then for the browser to have time. */
export async function quiet(calm: () => boolean, tries = 24): Promise<void> {
  for (let count = 0; count < tries && !calm(); count += 1)
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  await new Promise<void>((resolve) =>
    "requestIdleCallback" in window
      ? window.requestIdleCallback(() => resolve(), { timeout: 200 })
      : setTimeout(resolve, 16),
  );
}

/** Lets the page have its thread between two pieces of work that cannot wait for it to be idle. */
export const soon = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0));

/** Waits for the page to stand still, however long that takes; false when nobody waits for it any more. */
export async function atRest(calm: () => boolean, gone: () => boolean): Promise<boolean> {
  do await new Promise((resolve) => window.setTimeout(resolve, 16));
  while (!gone() && !calm());
  return !gone();
}
