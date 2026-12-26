/**
 * Finds the hand in the camera's pictures, away from the page so that looking never holds up drawing.
 *
 * The library reports its use to its maker's server once a minute. The page promises that nothing leaves this computer, so
 * the worker can reach its own site and nothing else; that is settled before the library is even loaded.
 */
import { patchOf, sandOf, spreadOf, type Patch } from "./focus";
import { canvasWith, missing, type Recipe } from "./programs";
import { Skin, type RawHand } from "./skin";

import type { SmallPicture } from "./room";
import type { HandLandmarker, WasmFileset } from "@mediapipe/tasks-vision";

/** What it works on, and how many hands it looks for. */
export type Means = { delegate: "GPU" | "CPU"; hands: 1 | 2 };

/** Where the library's program is served, for a worker of plain scripts and for one of modules. */
export type Library = Record<"plain" | "module", WasmFileset>;

export type ToTracker =
  | ({ kind: "open"; library: Library; model: string; hand: string; programs: string } & Means)
  | { kind: "look"; id: number; frame: VideoFrame | ImageBitmap; time: number; small: boolean };

export type FromTracker =
  | { kind: "ready"; took: number }
  | { kind: "failed"; message: string }
  | ({ kind: "seen"; id: number; took: number; hands: RawHand[] } & Read);

/** What else is read from a picture; most of it only where that is asked for. */
export type Read = {
  /** Hands that were not found in this picture; only their skin was followed (see skin.ts). */
  lost?: RawHand[];
  small?: SmallPicture;
  /** How far the camera spreads a point where the hand is, in pixels of its picture. */
  spread?: number;
  /** How strong the finest of its grain is there, of 255. */
  sand?: number;
};

type Scope = {
  fetch: typeof fetch;
  location: Location;
  XMLHttpRequest?: unknown;
  WebSocket?: unknown;
  EventSource?: unknown;
  import?: (address: string) => Promise<unknown>;
  importScripts: (...addresses: string[]) => void;
  postMessage(message: FromTracker, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<ToTracker>) => void) | null;
  navigator: { sendBeacon?: unknown };
};
const self_ = globalThis as unknown as Scope;

const ask = self_.fetch.bind(self_);
self_.fetch = (to, init) => {
  const address = new URL(to instanceof Request ? to.url : String(to), self_.location.href);
  if (address.origin !== self_.location.origin && address.protocol !== "blob:") {
    return Promise.reject(new TypeError("Only this site can be reached from here"));
  }
  return ask(to, init);
};
// the library uses none of these today; it could not use them tomorrow either
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource"] as const) {
  Object.defineProperty(self_, way, { value: undefined });
}

/** Whether this worker loads plain scripts; a module worker may not, and the library has a file for each. */
function isPlain(): boolean {
  try {
    self_.importScripts();
    return true;
  } catch {
    return false;
  }
}

/** The width of the small copy of a picture, from which the hand's own motion and the room's light are read. */
const ACROSS = 320;
let pen: OffscreenCanvasRenderingContext2D | null | undefined;
const skin = new Skin();

const sizeOf = (frame: VideoFrame | ImageBitmap): [number, number] =>
  frame instanceof ImageBitmap
    ? [frame.width, frame.height]
    : [frame.displayWidth, frame.displayHeight];

/** A small copy of a picture. The browser shrinks it beside the tracker's own work, much faster than a canvas would. */
async function shrink(frame: VideoFrame | ImageBitmap): Promise<SmallPicture | undefined> {
  const [w, h] = sizeOf(frame);
  const [width, height] = [ACROSS, Math.round((ACROSS * h) / w)];
  const small = await createImageBitmap(frame, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: "medium",
  });
  if (pen?.canvas.height !== height)
    pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  pen?.drawImage(small, 0, 0);
  small.close();
  return pen ? { data: pen.getImageData(0, 0, width, height).data, width, height } : undefined;
}

let finePen: OffscreenCanvasRenderingContext2D | null | undefined;
/** Where the hand was in the picture before, and which part of it is looked at closely next. */
let near: Float32Array | undefined;
let turn = 0;

/** A part of the picture as it is, round the hand. */
async function cut(frame: VideoFrame | ImageBitmap, points: Float32Array): Promise<Patch | null> {
  const { left, top, across } = patchOf(points, turn++, ...sizeOf(frame));
  const part = await createImageBitmap(frame, left, top, across, across);
  if (finePen?.canvas.width !== across)
    finePen = new OffscreenCanvas(across, across).getContext("2d", { willReadFrequently: true });
  finePen?.drawImage(part, 0, 0);
  part.close();
  if (!finePen) return null;
  const { data } = finePen.getImageData(0, 0, across, across);
  return { data, width: across, height: across, left, top };
}

let tracker: HandLandmarker | undefined;
let clock = 0;

/**
 * On the graphics card the first hand takes the library seconds, the ones after it milliseconds. A drawn hand gets that over
 * with before anybody waits for it. Answers how long a picture takes then.
 */
async function warmUp(hand: string): Promise<number> {
  let took = Infinity;
  try {
    const picture = await createImageBitmap(await (await ask(hand)).blob());
    // the first look finds the hand, the ones after it follow it, which is another part of the library
    for (let i = 0; i < 4; i++) {
      const began = performance.now();
      tracker?.detectForVideo(picture, ++clock);
      // while the page loads, the quickest one tells most about the computer
      took = Math.min(took, performance.now() - began);
    }
    picture.close();
  } catch {
    // then the first real picture is the slow one
  }
  return took;
}

// whoever writes the list for another version of the library finds here what it has to hold (see README.md of the files)
if (process.env.NODE_ENV === "development") Object.assign(self_, { missing });

/** A canvas on which the library finds its programs ready; without one it makes its own, and takes its time. */
async function canvasFor(list: string) {
  try {
    const { programs } = (await (await ask(list)).json()) as { programs: Recipe[] };
    return await canvasWith(programs);
  } catch {
    return undefined;
  }
}

async function open(means: Extract<ToTracker, { kind: "open" }>) {
  const { library, model, hand, delegate, hands } = means;
  const canvas = delegate === "GPU" ? await canvasFor(means.programs) : undefined;
  const { HandLandmarker } = await import("@mediapipe/tasks-vision");
  const plain = isPlain();
  if (!plain) {
    self_.import = (address) =>
      import(/* turbopackIgnore: true */ /* webpackIgnore: true */ address);
  }
  tracker = await HandLandmarker.createFromOptions(plain ? library.plain : library.module, {
    ...(canvas ? { canvas } : {}),
    baseOptions: { modelAssetPath: model, delegate },
    runningMode: "VIDEO",
    numHands: hands,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  self_.postMessage({ kind: "ready", took: await warmUp(hand) });
}

/** So many pictures one after the other that could not be looked at mean that the tracker is gone for good. */
const LOST = 30;
let missed = 0;

async function find(frame: VideoFrame | ImageBitmap, time: number, wanted: boolean) {
  // the tracker's clock only runs forwards
  clock = Math.max(clock + 1, Math.round(time));
  const shrinking = shrink(frame);
  // a failed copy is dealt with below, not while the tracker still looks
  shrinking.catch(() => undefined);
  const cutting = wanted && near ? cut(frame, near).catch(() => null) : null;
  const [width, height] = sizeOf(frame);
  const seen = tracker?.detectForVideo(frame, clock);
  const small = await shrinking;
  const flat = (list: readonly { x: number; y: number; z: number }[]) => {
    const into = new Float32Array(list.length * 3);
    list.forEach(({ x, y, z }, i) => into.set([x, y, z], 3 * i));
    return into;
  };
  const hands: RawHand[] = (seen?.landmarks ?? []).map((points, i) => ({
    points: flat(points),
    shape: flat(seen!.worldLandmarks[i]!),
    right: seen!.handedness[i]?.[0]?.categoryName === "Right",
    score: seen!.handedness[i]?.[0]?.score ?? 0,
  }));
  const lost = small ? skin.see(small, hands) : [];
  near = (hands[0] ?? lost[0])?.points;
  const patch = await cutting;
  const spread = patch && near && spreadOf(patch, near, width, height);
  const sand = patch && sandOf(patch);
  return {
    hands,
    lost,
    ...(small && wanted ? { small } : {}),
    ...(spread ? { spread } : {}),
    ...(sand ? { sand } : {}),
  };
}

async function look({ id, frame, time, small: wanted }: Extract<ToTracker, { kind: "look" }>) {
  const began = performance.now();
  let found: Awaited<ReturnType<typeof find>> = { hands: [], lost: [] };
  try {
    found = await find(frame, time, wanted);
    missed = 0;
  } catch (error) {
    // the page waits for an answer to every picture; one that went wrong shows no hand
    if (++missed === LOST) self_.postMessage({ kind: "failed", message: String(error) });
  } finally {
    frame.close();
  }
  self_.postMessage({ kind: "seen", id, took: performance.now() - began, ...found });
}

self_.onmessage = ({ data }) => {
  if (data.kind === "open") {
    open(data).catch((error: unknown) => {
      self_.postMessage({ kind: "failed", message: String(error) });
    });
  } else void look(data);
};
