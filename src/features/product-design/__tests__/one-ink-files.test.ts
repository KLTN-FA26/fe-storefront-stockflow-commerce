import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AT_HAND_REST_MS,
  OneInkFiles,
  REST_MS,
  type MadeFile,
  type MakeFile,
} from "../components/studio/one-ink-files";
import {
  addElement,
  createEditor,
  emptyDocument,
  isMade,
  oneInkPatch,
  updateElement,
  type DesignDocument,
  type EditorController,
  type ImageElement,
  type OneInkSetting,
} from "../engine";
import { bagM, imageEl } from "../engine/__tests__/fixtures";

const SETTING: OneInkSetting = { amount: 6, inverse: false, photo: false, color: "#000000" };
const inOneInk = (id: string, over: Partial<OneInkSetting> = {}, assetId = "asset-1") => {
  const el = imageEl(id, { assetId });
  return { ...el, ...oneInkPatch(el, { ...SETTING, ...over }) };
};

function studio(...images: ImageElement[]) {
  const document = images.reduce<DesignDocument>(
    (doc, el) => addElement(doc, "FRONT", el),
    emptyDocument(bagM),
  );
  const editor = createEditor({ template: bagM, document });
  return { editor, files: new OneInkFiles(editor) };
}
const imagesOf = (editor: EditorController) =>
  editor.store.getState().document.surfaces.FRONT!.elements as ImageElement[];
const slide = (editor: EditorController, id: string, amount: number) =>
  editor.apply((doc) => {
    const el = doc.surfaces.FRONT!.elements.find((e) => e.id === id) as ImageElement;
    return updateElement(doc, "FRONT", id, oneInkPatch(el, { ...SETTING, amount }));
  });

/** Stores a file per picture, named after its setting. */
const storing = () =>
  vi.fn<MakeFile>(async ({ oneInk }) => ({
    assetId: `made-${oneInk.source.assetId}-${oneInk.amount}`,
    widthPx: 2400,
    heightPx: 1600,
  }));
/** One that waits until it is told to end. */
function waiting() {
  const calls: { signal: AbortSignal; done(file: MadeFile): void; fail(error: Error): void }[] = [];
  const make: MakeFile = (_, signal) =>
    new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("aborted")));
      calls.push({ signal, done: resolve, fail: reject });
    });
  return { calls, make };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the files of images in one ink", () => {
  it("are made once the setting rests, and named without an undo step", async () => {
    const { editor, files } = studio(inOneInk("a"));
    const make = storing();
    files.follow(make);
    slide(editor, "a", 7);
    await vi.advanceTimersByTimeAsync(REST_MS - 100);
    slide(editor, "a", 8);
    await vi.advanceTimersByTimeAsync(REST_MS - 100);
    expect(make).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(make).toHaveBeenCalledTimes(1);
    expect(imagesOf(editor)[0]).toMatchObject({ assetId: "made-asset-1-8", naturalWidthPx: 2400 });

    editor.undo();
    expect(imagesOf(editor)[0]!.oneInk?.amount).toBe(7);
  });

  it("are made once for images that show the same picture, and used again for a setting gone back to", async () => {
    const { editor, files } = studio(inOneInk("a"), inOneInk("b"));
    const make = storing();
    files.follow(make);
    await vi.advanceTimersByTimeAsync(REST_MS);
    expect(make).toHaveBeenCalledTimes(1);
    expect(imagesOf(editor).every(isMade)).toBe(true);

    slide(editor, "a", 9);
    await vi.advanceTimersByTimeAsync(REST_MS);
    slide(editor, "a", 6);
    await vi.advanceTimersByTimeAsync(0);
    expect(imagesOf(editor)[0]).toMatchObject({ assetId: "made-asset-1-6" });
    expect(make).toHaveBeenCalledTimes(2);
  });

  it("are not made for a setting left behind while they were made", async () => {
    const { editor, files } = studio(inOneInk("a"));
    const { calls, make } = waiting();
    files.follow(make);
    await vi.advanceTimersByTimeAsync(REST_MS);
    slide(editor, "a", 9);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(files.store.getState().failed.size).toBe(0);
    await vi.advanceTimersByTimeAsync(REST_MS);
    expect(calls).toHaveLength(2);
    calls[1]!.done({ assetId: "made-9", widthPx: 1200, heightPx: 800 });
    await vi.advanceTimersByTimeAsync(0);
    expect(imagesOf(editor)[0]!.assetId).toBe("made-9");
  });

  it("that fail say so, hold up no other, and are tried again when asked", async () => {
    const { editor, files } = studio(inOneInk("a"), inOneInk("b", {}, "asset-2"));
    const make = storing();
    make.mockRejectedValueOnce(new Error("no net"));
    files.follow(make);
    await vi.advanceTimersByTimeAsync(REST_MS);
    expect([...files.store.getState().failed.values()]).toEqual([new Error("no net")]);
    expect(imagesOf(editor).map(isMade)).toEqual([false, true]);
    await vi.advanceTimersByTimeAsync(10 * REST_MS);
    expect(make).toHaveBeenCalledTimes(2);

    files.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(imagesOf(editor).every(isMade)).toBe(true);
    expect(files.store.getState().failed.size).toBe(0);
  });

  it("are made at once for a submission, which learns whether all of them are there", async () => {
    const { editor, files } = studio(inOneInk("a"), inOneInk("b", { amount: 3 }));
    const make = storing();
    files.follow(make);
    const settled = files.settle();
    await vi.advanceTimersByTimeAsync(0);
    await expect(settled).resolves.toBe(true);
    expect(imagesOf(editor).every(isMade)).toBe(true);

    slide(editor, "a", 9);
    make.mockRejectedValueOnce(new Error("no net"));
    const failing = files.settle();
    await vi.advanceTimersByTimeAsync(0);
    await expect(failing).resolves.toBe(false);
  });

  it("wait while their setting is at hand, not longer than for a while", async () => {
    const { editor, files } = studio(inOneInk("a"), inOneInk("b", { amount: 3 }));
    const make = storing();
    files.follow(make);
    editor.select("a");
    await vi.advanceTimersByTimeAsync(REST_MS);
    expect(imagesOf(editor).map(isMade)).toEqual([false, true]);
    slide(editor, "a", 9);
    await vi.advanceTimersByTimeAsync(AT_HAND_REST_MS - 100);
    expect(make).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(imagesOf(editor)[0]!.assetId).toBe("made-asset-1-9");
  });

  it("are made soon after the customer has gone on to something else", async () => {
    const { editor, files } = studio(inOneInk("a"), inOneInk("b"));
    const make = storing();
    files.follow(make);
    editor.select("a");
    for (const amount of [7, 8, 9]) {
      slide(editor, "a", amount);
      await vi.advanceTimersByTimeAsync(REST_MS + 100);
    }
    expect(make).toHaveBeenCalledTimes(1);
    editor.select("b");
    await vi.advanceTimersByTimeAsync(REST_MS);
    expect(imagesOf(editor).map(({ assetId }) => assetId)).toEqual([
      "made-asset-1-9",
      "made-asset-1-6",
    ]);
  });

  it("wait with nothing selected where the ink is the whole design's", async () => {
    const { editor, files } = studio(inOneInk("a"));
    const make = storing();
    editor.derive((doc) => ({ ...doc, oneInk: { color: "#000000" } }));
    files.follow(make);
    await vi.advanceTimersByTimeAsync(REST_MS);
    expect(make).not.toHaveBeenCalled();
    const settled = files.settle();
    await vi.advanceTimersByTimeAsync(0);
    await expect(settled).resolves.toBe(true);
    expect(make).toHaveBeenCalledTimes(1);
  });

  it("are left alone once the studio closes", async () => {
    const { files } = studio(inOneInk("a"));
    const { calls, make } = waiting();
    const stop = files.follow(make);
    await vi.advanceTimersByTimeAsync(REST_MS);
    stop();
    expect(calls[0]!.signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(10 * REST_MS);
    expect(calls).toHaveLength(1);
    await expect(files.settle()).resolves.toBe(false);
  });
});
