import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_SAMPLES, sampleDrawingOf } from "@/lib/api/mock-fixtures/library-samples";

import { SamplePreview } from "../components/sample-preview";
import { SHOWN_ON } from "../samples/shown-on";
import { samplePreviewRequestSchema } from "../schemas-sample-preview";
import { fonts, PRODUCTS, sampleNamed, settingOf } from "./samples-harness";
import { layOut } from "../samples/layout";
import { createSurfaces } from "../engine";

const OFFICE = "https://office.example";
const ORIGINS = [OFFICE];

const parent = { postMessage: vi.fn() };
const answers = () => parent.postMessage.mock.calls.map(([answer]) => answer as { type: string });
const last = () => parent.postMessage.mock.calls.at(-1)!;

const say = (data: unknown, { origin = OFFICE, source = parent as unknown as Window } = {}) =>
  act(async () => {
    window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
    await Promise.resolve();
  });

async function requestFor(name: string, over: object = {}) {
  const sample = MOCK_SAMPLES.items.find((one) => one.name === name)!;
  const keys = sample.pieces.flatMap((piece) => piece.drawingKey ?? []);
  const drawings = Object.fromEntries(
    await Promise.all(keys.map(async (key) => [key, await sampleDrawingOf(key)] as const)),
  );
  return {
    type: "sample-preview:draw",
    requestId: "one",
    sample,
    drawings,
    words: { name: "Phin & Mây", line: "" },
    oneInk: false,
    ...over,
  };
}

describe("the hidden page that draws samples for the back office", () => {
  beforeEach(() => {
    parent.postMessage.mockClear();
    vi.spyOn(window, "parent", "get").mockReturnValue(parent as unknown as Window);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
      done(new Blob(["png"], { type: "image/png" })),
    );
    render(<SamplePreview origins={ORIGINS} fonts={fonts} />);
  });
  afterEach(() => vi.restoreAllMocks());

  it("says that it is there", () => {
    expect(answers()).toEqual([{ type: "sample-preview:ready", protocol: 1 }]);
  });

  it("draws a sample on every kind of product it is offered on", async () => {
    const request = await requestFor("Chỉ tên quán");
    const { sample } = request;
    const only = { ...sample, placements: { CUP: 1, BOX: 2 } };
    await say({ ...request, sample: only });
    await waitFor(() => expect(answers()).toHaveLength(2));
    const [answer, target] = last();
    expect(target).toBe(OFFICE);
    expect(answer).toMatchObject({
      type: "sample-preview:drawn",
      requestId: "one",
      pictures: [
        { product: "CUP", image: expect.any(Blob) },
        { product: "BOWL", reason: "FAMILY" },
        { product: "BOX", image: expect.any(Blob) },
        { product: "BAG", reason: "FAMILY" },
      ],
    });
  });

  it("draws one that brown paper cannot carry on white stock", async () => {
    await say(await requestFor("Tết đỏ"));
    await waitFor(() => expect(answers()).toHaveLength(2));
    expect(last()[0]).toMatchObject({
      pictures: ["CUP", "BOWL", "BOX", "BAG"].map((product) => ({
        product,
        image: expect.any(Blob),
      })),
    });
  });

  it("draws in one ink too", async () => {
    await say(await requestFor("Tết đỏ", { oneInk: true }));
    await waitFor(() => expect(answers()).toHaveLength(2));
    expect(last()[0]).toMatchObject({ type: "sample-preview:drawn" });
  });

  it("says so when it cannot: a drawing is missing, or it does not know such a sample", async () => {
    await say(await requestFor("Tết đỏ", { drawings: {} }));
    await waitFor(() => expect(answers()).toHaveLength(2));
    expect(last()).toEqual([{ type: "sample-preview:failed", requestId: "one" }, OFFICE]);
    await say(await requestFor("Tết đỏ", { requestId: "two", sample: { layout: "SPIRAL" } }));
    expect(last()).toEqual([{ type: "sample-preview:failed", requestId: "two" }, OFFICE]);
  });

  it("answers no other page, and draws of many requests the last", async () => {
    const request = await requestFor("Chỉ tên quán");
    await say(request, { origin: "https://elsewhere.example" });
    await say(request, { source: window });
    await say({ hello: "there" });
    expect(answers()).toHaveLength(1);
    await act(async () => {
      for (const requestId of ["a", "b", "c"])
        window.dispatchEvent(
          new MessageEvent("message", {
            data: { ...request, requestId },
            origin: OFFICE,
            source: parent as unknown as Window,
          }),
        );
      await Promise.resolve();
    });
    await waitFor(() => expect(last()[0]).toMatchObject({ requestId: "c" }));
    expect(answers().map((answer) => "requestId" in answer && answer.requestId)).toEqual([
      false,
      "a",
      "c",
    ]);
  });
});

describe("the products a sample is shown on", () => {
  it("are one of each kind, and lay a sample as the shop's own do", () => {
    expect(SHOWN_ON.map(({ family }) => family)).toEqual(["CUP", "BOWL", "BOX", "BAG"]);
    const names = [
      "a paper cup, all round",
      "a brown bowl, all round",
      "a box, all six faces",
      "a brown bag, all faces",
    ] as const;
    names.forEach((name, i) => {
      const { template, option } = SHOWN_ON[i]!;
      expect(template.model).toEqual(PRODUCTS[name][0].model);
      const { setting, blank } = settingOf(name);
      const shown = { ...settingOf(name).setting, template, option };
      const sample = sampleNamed("Chỉ tên quán");
      const words = { name: "Phin", line: "", logo: null };
      const elements = (doc: typeof blank) =>
        Object.values(doc.surfaces).flatMap(({ elements: all }) =>
          all.map(({ placement }) => placement),
        );
      const surfaces = createSurfaces(template, "FLAT_DEVELOPED");
      expect(elements(layOut(blank, sample, words, "own", { ...shown, surfaces }))).toEqual(
        elements(layOut(blank, sample, words, "own", setting)),
      );
    });
  });

  it("are asked for by what the back office sends", async () => {
    expect(samplePreviewRequestSchema.safeParse(await requestFor("Tết đỏ")).success).toBe(true);
  });
});
