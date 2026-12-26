import { createStore } from "zustand";

import {
  imagesOf,
  isMade,
  oneInkKey,
  withMadePicture,
  type EditorController,
  type ImageElement,
  type OneInk,
  type PrintAreaCode,
} from "../../engine";

/** How long after the last change the file of a picture is made. */
export const REST_MS = 2500;
/**
 * And while its setting is at hand, on the selected image or on the whole design: a design holds so many images, and
 * none that was stored for a setting tried on the way can be taken out again.
 */
export const AT_HAND_REST_MS = 30_000;

export type MadeFile = { assetId: string; widthPx: number; heightPx: number };
/** A picture the document waits for, and an image that shows it. */
export type WantedPicture = {
  key: string;
  oneInk: OneInk;
  code: PrintAreaCode;
  element: ImageElement;
  /** Its setting is on the bar right now. */
  atHand: boolean;
};
/** Makes and stores the file of one picture; rejects when it cannot. */
export type MakeFile = (wanted: WantedPicture, signal: AbortSignal) => Promise<MadeFile>;

/** Why pictures could not be made, by key (`oneInkKey`). */
export type OneInkFailures = { failed: ReadonlyMap<string, unknown> };

/**
 * The files behind the images in one ink. While the customer chooses, the views draw a picture made in the browser
 * (`OneInkPictures`); once the setting rests, the same picture is made at print size, stored among the design's images
 * and named by the document. That is no edit of the customer's, so it is no undo step.
 */
export class OneInkFiles {
  readonly store = createStore<OneInkFailures>()(() => ({ failed: new Map() }));
  /** Every file met or made in this visit: a setting gone back to has its own already. */
  private readonly made = new Map<string, MadeFile>();
  private make: MakeFile | null = null;
  private resting: ReturnType<typeof setTimeout> | undefined;
  private job: { key: string; stop: AbortController } | null = null;
  private running: Promise<void> | null = null;
  private hurried = 0;

  constructor(private readonly editor: EditorController) {}

  /** Keeps the document's pictures made by `make`, until the answer is called. */
  follow(make: MakeFile): () => void {
    this.make = make;
    this.look();
    const unsubscribe = this.editor.store.subscribe((state, previous) => {
      if (state.document !== previous.document || state.selectedId !== previous.selectedId)
        queueMicrotask(() => this.look());
    });
    return () => {
      unsubscribe();
      this.make = null;
      clearTimeout(this.resting);
      this.job?.stop.abort();
    };
  }

  /** Tries those that failed once more, now. */
  retry(): void {
    this.store.setState({ failed: new Map() });
    void this.start(true);
  }

  /** Makes what the document still waits for, now; answers whether every picture has its file. */
  async settle(): Promise<boolean> {
    if (this.store.getState().failed.size > 0) this.store.setState({ failed: new Map() });
    this.hurried++;
    try {
      while (this.wanted().length > 0) await this.start(true);
    } finally {
      this.hurried--;
    }
    return this.images().every(({ element }) => isMade(element));
  }

  private images() {
    return imagesOf(this.editor.store.getState().document);
  }

  /** The pictures waited for, each once, without those that failed. */
  private wanted(): WantedPicture[] {
    if (!this.make) return [];
    const { failed } = this.store.getState();
    const { document, selectedId } = this.editor.store.getState();
    const byKey = new Map<string, WantedPicture>();
    for (const { code, element } of this.images()) {
      const { oneInk } = element;
      if (!oneInk || isMade(element)) continue;
      const key = oneInkKey(oneInk);
      if (failed.has(key)) continue;
      const isAtHand =
        selectedId === null ? document.oneInk !== undefined : selectedId === element.id;
      const atHand = isAtHand || (byKey.get(key)?.atHand ?? false);
      byKey.set(key, { key, oneInk, code, element, atHand });
    }
    return [...byKey.values()];
  }

  private look(): void {
    if (!this.make) return;
    for (const { element } of this.images()) {
      const { oneInk, assetId, naturalWidthPx: widthPx, naturalHeightPx: heightPx } = element;
      if (oneInk && isMade(element))
        this.made.set(oneInkKey(oneInk), { assetId, widthPx, heightPx });
    }
    this.nameFiles();
    const wanted = this.wanted();
    const { job } = this;
    if (job && !wanted.some(({ key }) => key === job.key)) job.stop.abort();
    if (this.running) return;
    clearTimeout(this.resting);
    if (wanted.length === 0) return;
    const all = wanted.every(({ atHand }) => atHand);
    this.resting = setTimeout(() => void this.start(all), all ? AT_HAND_REST_MS : REST_MS);
  }

  /** Writes the files known into the images that wait for them. */
  private nameFiles(): void {
    for (const { key } of this.wanted()) {
      const file = this.made.get(key);
      if (file) this.editor.derive((doc) => withMadePicture(doc, key, file));
    }
  }

  /** Makes the pictures waited for: `all` of them, or those whose setting is not at hand. */
  private start(all: boolean): Promise<void> {
    clearTimeout(this.resting);
    return (this.running ??= this.makeAll(all).finally(() => {
      this.running = null;
      this.look();
    }));
  }

  private async makeAll(all: boolean): Promise<void> {
    const first = () => this.wanted().find(({ atHand }) => all || this.hurried > 0 || !atHand);
    for (let next = first(); next; next = first()) {
      const finished = await this.makeOne(next);
      // The setting moved on: the new one rests first too, unless a submission waits for it.
      if (!finished && this.hurried === 0) return;
    }
  }

  /** `false` when it was stopped, because nothing waits for it any more. */
  private async makeOne(wanted: WantedPicture): Promise<boolean> {
    const { make } = this;
    if (!make) return false;
    const stop = new AbortController();
    this.job = { key: wanted.key, stop };
    try {
      this.made.set(wanted.key, await make(wanted, stop.signal));
      this.nameFiles();
    } catch (error) {
      if (stop.signal.aborted) return false;
      const { failed } = this.store.getState();
      this.store.setState({ failed: new Map(failed).set(wanted.key, error) });
    } finally {
      this.job = null;
    }
    return true;
  }
}
