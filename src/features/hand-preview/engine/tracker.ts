import type { Flow } from "./flow";
import type { SeenHand } from "./hand";
import type { RawHand } from "./skin";
import type { FromTracker, Library, Means, Read, ToTracker } from "./tracker.worker";

/** The library's own program, for either kind of worker: files of the package that the page serves beside its own. */
const libraryOf = (): Library => ({
  plain: {
    wasmLoaderPath: new URL("@mediapipe/tasks-vision/vision_wasm_internal.js", import.meta.url)
      .href,
    wasmBinaryPath: new URL("@mediapipe/tasks-vision/vision_wasm_internal.wasm", import.meta.url)
      .href,
  },
  module: {
    wasmLoaderPath: new URL(
      "@mediapipe/tasks-vision/vision_wasm_module_internal.js",
      import.meta.url,
    ).href,
    wasmBinaryPath: new URL(
      "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm",
      import.meta.url,
    ).href,
  },
});

/** Turns a hand of the camera's picture into the mirrored picture people see themselves in. */
export function mirrored(
  { points, shape, right, score, flow }: RawHand,
  width: number,
  height: number,
): SeenHand {
  const count = points.length / 3;
  const flat = new Float32Array(count * 2);
  const space = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    flat[2 * i] = (1 - points[3 * i]!) * width;
    flat[2 * i + 1] = points[3 * i + 1]! * height;
    // the tracker's axes run right, down and away; ours right, up and towards the viewer, and right is left in a mirror
    space[3 * i] = -shape[3 * i]!;
    space[3 * i + 1] = -shape[3 * i + 1]!;
    space[3 * i + 2] = -shape[3 * i + 2]!;
  }
  return {
    points: flat,
    shape: space,
    right: !right,
    score,
    flow: flow && flowInMirror(flow.places, flow.across, width),
  };
}

/** The same for the places of the skin, whose pixel (x, y) of the small copy lies at (width - s (x + 1/2), s (y + 1/2)). */
export function flowInMirror(flow: Flow, across: number, width: number): Flow {
  const s = width / across;
  const into = new Float32Array(flow.length);
  for (let i = 0; i < flow.length; i += 4) {
    into[i] = width - s * (flow[i]! + 0.5);
    into[i + 1] = s * (flow[i + 1]! + 0.5);
    into[i + 2] = -s * flow[i + 2]!;
    into[i + 3] = s * flow[i + 3]!;
  }
  return into;
}

/** What was found in one picture. */
export type Seen = Read & {
  hands: RawHand[];
  took: number;
  /** What a second tracker, which looks less often, has found in the meantime: in a picture a little older. */
  beside?: { hands: RawHand[]; time: number };
};

export type Tracker = {
  /** Settles when hands can be looked for, with the milliseconds a picture takes. */
  ready: Promise<number>;
  /** Settles, if ever, when the tracker has stopped working. */
  lost: Promise<void>;
  /** Looks for hands in a picture, which is freed here; `small` asks for what else can be read from it as well. One at a time. */
  look(frame: VideoFrame | ImageBitmap, time: number, small?: boolean): Promise<Seen>;
  close(): void;
};

/** Starts the worker that looks for hands; `folder` is where the model's files are served. */
export function openTracker(folder: string, means: Means): Tracker {
  const worker = new Worker(new URL("./tracker.worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, (seen: Seen) => void>();
  let id = 0;
  const tell = (message: ToTracker, transfer: Transferable[] = []) =>
    worker.postMessage(message, transfer);
  let say = () => {};
  const lost = new Promise<void>((done) => (say = done));
  const ready = new Promise<number>((done, fail) => {
    const lose = (why: string) => {
      fail(new Error(why));
      // whoever waits for a picture is told that nothing was found in it
      waiting.forEach((answer) => answer({ hands: [], took: 0 }));
      waiting.clear();
      say();
    };
    worker.onmessage = ({ data }: MessageEvent<FromTracker>) => {
      if (data.kind === "ready") done(data.took);
      else if (data.kind === "failed") lose(data.message);
      else {
        waiting.get(data.id)?.(data);
        waiting.delete(data.id);
      }
    };
    worker.onerror = (event) => lose(event.message || "The hand tracker did not start");
  });
  ready.catch(() => undefined);
  const from = new URL(folder, location.href);
  tell({
    kind: "open",
    library: libraryOf(),
    model: new URL("hand_landmarker.task", from).href,
    hand: new URL("hand.webp", from).href,
    programs: new URL("programs.json", from).href,
    ...means,
  });
  return {
    ready,
    lost,
    look: (frame, time, small = false) =>
      new Promise((done) => {
        waiting.set(++id, done);
        tell({ kind: "look", id, frame, time, small }, [frame]);
      }),
    close: () => worker.terminate(),
  };
}
