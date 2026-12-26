import { CameraError, openCamera, type Camera, type CameraTrouble } from "./camera";
import { usualLens, type SeenHand } from "./hand";
import { Holder } from "./holder";
import { Stage } from "./stage";
import { mirrored, type Seen } from "./tracker";
import { openTrackers, type Trackers } from "./trackers";
import { CameraWatch, type Gain } from "./watch";
import { wear, type Worn } from "./worn";

import type { RawHand } from "./skin";
import type { Product, Thing } from "./things";
import type { HandsBeside } from "./two-hands";

/** What the page shows beside the picture. */
export type PreviewState = {
  camera: "off" | "opening" | "on" | CameraTrouble;
  /** Whether the picture is drawn here yet; until then the camera's own is shown. */
  drawn: boolean;
  /** Whether the hand tracker can look yet. */
  tracker: "loading" | "ready" | "failed";
  /** How the product is held, once it is built. */
  thing: "loading" | "failed" | Thing["hold"];
  /** Whether the chosen thing is in the hand right now, and whether it hangs too low there to be seen. */
  holding: boolean;
  low: boolean;
};

/** Numbers of the last second, for measuring. */
export type PreviewNumbers = {
  /** Pictures a second from the camera, and how many were drawn since it was opened. */
  pictures: number;
  drawn: number;
  looking: number;
  drawing: number;
  behind: number;
  clicked: number;
};

/** The longest that the first picture waits for the graphics card to be ready, milliseconds. */
const PATIENT = 4000;
const after = (time: number) => new Promise((done) => setTimeout(done, time));
const OFF = { camera: "off", drawn: false, holding: false, low: false } as const;

/** Before anything is opened or built. */
export const AT_FIRST: PreviewState = { ...OFF, tracker: "loading", thing: "loading" };

/** The camera, the tracker, the hand and the stage, joined. Everything it opens it closes. */
export class HandPreview {
  private readonly stage: Stage;
  private readonly holder = new Holder();
  private readonly tracker: Trackers;
  private readonly watch = new CameraWatch();
  private camera: Camera | undefined;
  private state = AT_FIRST;
  private wanted = 0;
  private worn: Worn | undefined;
  private busy = false;
  private closed = false;
  private rafId = 0;
  private drawnAt = 0;
  private lit = 0;
  private openedAt = 0;
  private slow = 0;
  private pace: number[] = [];
  readonly numbers: PreviewNumbers = {
    pictures: 0,
    drawn: 0,
    looking: 0,
    drawing: 0,
    behind: 0,
    clicked: 0,
  };

  /**
   * Throws where the browser cannot draw in three dimensions.
   *
   * @param places Where the picture is drawn, and where the camera's own is shown until then.
   */
  constructor(
    private readonly places: { canvas: HTMLCanvasElement; camera: HTMLElement },
    folder: string,
    private readonly tell: (state: PreviewState) => void,
  ) {
    // the graphics card may be taken away from the page at any time, and with it all that was drawn
    this.stage = new Stage(places.canvas, () => {
      this.shut();
      this.change({ camera: "failed" });
    });
    this.tracker = openTrackers(folder);
    this.tracker.ready.then(
      () => this.change({ tracker: "ready" }),
      () => this.change({ tracker: "failed" }),
    );
    void this.tracker.lost.then(() => this.change({ tracker: "failed" }));
    this.tick = this.tick.bind(this);
  }

  private change(part: Partial<PreviewState>) {
    if (this.closed) return;
    const next = { ...this.state, ...part };
    if ((Object.keys(part) as (keyof PreviewState)[]).every((key) => this.state[key] === next[key]))
      return;
    this.state = next;
    this.tell(next);
  }

  get spin() {
    return this.holder.spin;
  }

  /** The person's hand against an adult's. */
  set size(value: number) {
    this.holder.size = value;
  }

  resize(width: number, height: number) {
    this.stage.resize(width, height);
  }

  /** Turns the camera on; must be called from a click. */
  async open() {
    if (this.camera || this.state.camera === "opening") return;
    this.openedAt = performance.now();
    this.numbers.clicked = 0;
    this.numbers.drawn = 0;
    this.change({ camera: "opening" });
    try {
      const camera = await openCamera();
      if (this.closed) return camera.close();
      this.camera = camera;
      this.places.camera.replaceChildren(camera.video);
      this.change({ camera: "on" });
      // the visitor sees the room at once; drawn pictures would come slowly until the graphics card is ready for the tracker,
      // and the thing is to be smooth from the first moment on
      await Promise.race([this.tracker.settled, after(PATIENT)]);
      if (this.camera !== camera) return;
      this.listen(camera);
      this.rafId = requestAnimationFrame(this.tick);
    } catch (error) {
      this.change({ camera: error instanceof CameraError ? error.trouble : "failed" });
    }
  }

  /** Turns the camera off, and its light with it. */
  shut() {
    cancelAnimationFrame(this.rafId);
    this.camera?.close();
    this.camera = undefined;
    this.places.camera.replaceChildren();
    this.watch.forget();
    this.change(OFF);
  }

  /** Builds a product and puts it in the hand; the one before goes when the new one is there. */
  async take(product: Product) {
    const mine = ++this.wanted;
    this.change({ thing: "loading" });
    try {
      const worn = await wear(product, this.stage);
      await this.stage.prepare(worn.root);
      if (mine !== this.wanted || this.closed) return worn.free();
      this.stage.hold(worn.root, worn.solid);
      this.holder.take(worn.thing, -(product.turned ?? 0));
      this.worn?.free();
      this.worn = worn;
      await this.stage.rehearse();
      if (mine === this.wanted) this.change({ thing: worn.thing.hold });
    } catch {
      if (mine === this.wanted) this.change({ thing: "failed" });
    }
  }

  private listen(camera: Camera) {
    const next = (now: number, { mediaTime }: VideoFrameCallbackMetadata) => {
      if (this.camera !== camera) return;
      camera.video.requestVideoFrameCallback(next);
      this.measure(now, camera);
      if (!this.busy) void this.look(camera, now, mediaTime * 1000);
    };
    camera.video.requestVideoFrameCallback(next);
  }

  /** Counts the camera's pictures; a dim room makes it slow, and then its shutter is held short. */
  private measure(now: number, camera: Camera) {
    this.pace.push(now);
    while (this.pace.length > 2 && now - this.pace[0]! > 1500) this.pace.shift();
    if (this.pace.length < 6) return;
    this.numbers.pictures = ((this.pace.length - 1) * 1000) / (now - this.pace[0]!);
    if (this.numbers.pictures > 21) this.slow = 0;
    else if (++this.slow === 12) void camera.hurry();
  }

  /** One picture: found in the worker, then drawn together with what was found in it. */
  private async look({ video }: Camera, now: number, time: number) {
    this.busy = true;
    let kept: VideoFrame | ImageBitmap | undefined;
    try {
      let hands: SeenHand[] = [];
      let lost: SeenHand[] = [];
      const took = performance.now();
      const picture =
        typeof VideoFrame === "undefined" ? await createImageBitmap(video) : new VideoFrame(video);
      kept = picture;
      const { width, height } = sizeOf(picture);
      const lens = usualLens(width, height);
      let small: Seen["small"];
      let fine: Pick<Seen, "spread" | "sand"> = {};
      let beside: HandsBeside | undefined;
      if (this.state.tracker === "ready") {
        const wantsLight = now - this.lit > 90;
        const copy =
          picture instanceof ImageBitmap ? await createImageBitmap(picture) : picture.clone();
        const seen = await this.tracker.look(copy, time, wantsLight);
        const shown = (one: RawHand) => mirrored(one, width, height);
        hands = seen.hands.map(shown);
        lost = (seen.lost ?? []).map(shown);
        beside = seen.beside && { ...seen.beside, hands: seen.beside.hands.map(shown) };
        ({ small } = seen);
        fine = seen;
        this.numbers.looking = performance.now() - took;
      }
      if (this.closed || !this.camera) return;
      this.holder.see(hands, lens, time, beside, lost);
      let gain: Gain | undefined;
      if (small) {
        const dt = Math.min((now - this.lit) / 1000, 1);
        this.holder.lit(small, dt);
        gain = this.watch.see(small, this.stage.hand, dt);
        this.stage.grain = this.watch.grain;
        this.watch.focus(fine, dt);
        this.stage.spread = this.watch.spread;
        this.lit = now;
      }
      this.stage.look(picture, lens, gain);
      this.draw(performance.now());
      this.numbers.drawn++;
      this.numbers.behind = performance.now() - now;
      if (this.holder.holding && !this.numbers.clicked)
        this.numbers.clicked = performance.now() - this.openedAt;
      this.change({ drawn: true, holding: this.holder.holding, low: this.holder.low });
    } finally {
      kept?.close();
      this.busy = false;
    }
  }

  private draw(now: number) {
    const began = performance.now();
    const drawn = this.holder.drawn(now);
    this.worn?.pull?.(drawn.gathered);
    this.stage.draw(drawn);
    this.drawnAt = now;
    this.numbers.drawing = performance.now() - began;
  }

  /** Between two pictures only a thing that turns is drawn again. */
  private tick() {
    this.rafId = requestAnimationFrame(this.tick);
    const now = performance.now();
    if (this.holder.spin.moving && now - this.drawnAt > 12) this.draw(now);
  }

  dispose() {
    this.shut();
    this.closed = true;
    this.tracker.close();
    this.stage.hold(undefined);
    this.worn?.free();
    this.worn = undefined;
    this.stage.dispose();
  }
}

function sizeOf(picture: VideoFrame | ImageBitmap): { width: number; height: number } {
  return picture instanceof ImageBitmap
    ? { width: picture.width, height: picture.height }
    : { width: picture.displayWidth, height: picture.displayHeight };
}
