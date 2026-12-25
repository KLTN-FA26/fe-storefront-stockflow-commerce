import { atRest } from "./idle";

/** What the worker does: asks the graphics card something it cannot answer before it is through with the rest. */
const ASKS = `
const gl = new OffscreenCanvas(1, 1).getContext("webgl2");
onmessage = () => { gl?.getError(); postMessage(0); };`;
/** The longest anybody waits for the card, and how long the worker stays after the last question, in milliseconds. */
const PATIENCE = 3000;
const STAYS = 10000;

let worker: Worker | null = null;
/** No worker is to be had, or none that can draw: the page asks for itself. */
let alone = false;
let leaves = 0;
/** Whoever has asked, in that order. */
const waiting: (() => void)[] = [];

const leave = () => {
  worker?.terminate();
  worker = null;
  waiting.splice(0).forEach((go) => go());
};

function send(): Worker {
  const address = URL.createObjectURL(new Blob([ASKS], { type: "text/javascript" }));
  const made = new Worker(address);
  made.onmessage = () => waiting.shift()?.();
  made.onerror = () => {
    alone = true;
    leave();
  };
  return made;
}

/**
 * Waits until the graphics card has done what it was asked for so far. While a page opens the card is busy with it, for
 * a second and more on a first visit, and whoever wants an answer of it meanwhile, a WebGL surface or a first canvas,
 * stands still until then. So a worker stands there instead, and the page, which goes on, is answered at once afterwards.
 */
export function cardRests(): Promise<void> {
  if (alone) return Promise.resolve();
  try {
    worker ??= send();
  } catch {
    alone = true;
    return Promise.resolve();
  }
  worker.postMessage(0);
  window.clearTimeout(leaves);
  leaves = window.setTimeout(leave, STAYS);
  return new Promise((resolve) => {
    waiting.push(resolve);
    window.setTimeout(resolve, PATIENCE);
  });
}

/**
 * Waits for the moment for work that cannot go on without the card's answer: the page stands still, and the card is
 * through with what others have given it meanwhile. False when nobody waits for it any more.
 */
export async function allRests(calm: () => boolean, gone: () => boolean): Promise<boolean> {
  do {
    if (!(await atRest(calm, gone))) return false;
    await cardRests();
  } while (!calm());
  return !gone();
}
