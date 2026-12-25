/**
 * Work the page can do without being seen to: a stretch of it stops at every `yield`, and goes on in a moment the
 * browser has nothing to do and nothing moves. A promise it yields is waited for.
 */
export type Stretch = Generator<void | Promise<unknown>, void>;

/** How often a queue that gives way to what moves looks again, in milliseconds. */
const AGAIN = 60;

const idle = (then: () => void) => {
  if (typeof requestIdleCallback === "function") requestIdleCallback(then, { timeout: 300 });
  else setTimeout(then, 30);
};

export interface Work {
  /** Drops what is not done yet. */
  stop: () => void;
}

/**
 * Does one stretch after another. What gets no calm moment for `patience` milliseconds is done all the same, still
 * piece by piece: the camera waits for it.
 */
export function doInTurn(
  stretches: readonly Stretch[],
  calm: () => boolean,
  done?: () => void,
  patience = 1500,
): Work {
  const left = [...stretches];
  const asked = performance.now();
  let gone = false;
  const step = () => {
    if (gone) return;
    const [stretch] = left;
    if (!stretch) return done?.();
    if (!calm() && performance.now() - asked < patience) return void setTimeout(step, AGAIN);
    idle(async () => {
      if (gone) return;
      try {
        const piece = stretch.next();
        if (piece.done) left.shift();
        else await piece.value;
      } catch {
        // One that fails leaves its product as it was; the others are not held up by it.
        left.shift();
      }
      step();
    });
  };
  step();
  return {
    stop() {
      gone = true;
      left.forEach((stretch) => stretch.return());
    },
  };
}
