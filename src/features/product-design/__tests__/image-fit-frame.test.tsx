import { act, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { signIn, signOut } from "@/test/render";

import { BAR_SECTIONS, ContextBar } from "../components/studio/context-bar";
import { FILL_FACE_LABEL } from "../components/studio/fit-labels";
import { RemoveBackgroundProvider } from "../components/studio/remove-background";
import { nearestOpenPoint } from "../components/studio/safe-fit";
import { choiceFrames } from "../components/studio/studio-paint";
import {
  blankSheets,
  createSurfaces,
  elementOutline,
  type CustomizationTemplate,
  type ImageElement,
} from "../engine";
import { boxM, cup12oz, imageEl, sizer } from "../engine/__tests__/fixtures";
import { areaIssues } from "../engine/preflight/rules/area";
import { resolutionIssues } from "../engine/preflight/rules/resolution";
import type { SurfaceScope } from "../engine/preflight/types";
import type { PrintOption } from "../print-option-schema";
import { renderArtworkPanel, SCREEN_3 } from "./artwork-harness";

beforeEach(() => signIn());
afterEach(() => signOut());

/** The bar over a cup printed as `over` says, with one image centred at `u`, selected. */
function barOver(
  over: Partial<PrintOption>,
  u: number,
  image: Partial<ImageElement> = {},
  template: CustomizationTemplate = cup12oz,
) {
  const base = imageEl("i", { widthMm: 36, heightMm: 20, ...image });
  const element = { ...base, placement: { ...base.placement, u } };
  const panel = renderArtworkPanel(
    <RemoveBackgroundProvider>
      <ContextBar sections={BAR_SECTIONS} />
    </RemoveBackgroundProvider>,
    {
      template,
      option: { ...SCREEN_3, frameWidthMm: 60, ...over },
      content: { elements: [element] },
    },
  );
  act(() => panel.editor.select("i"));
  const surface = panel.services.surfaces.byCode[panel.code]!;
  const frames = choiceFrames(panel.services, surface)!;
  const read = () =>
    panel.editor.store.getState().document.surfaces[panel.code]!.elements[0] as ImageElement;
  const scope = {
    input: { sizer, template },
    surface,
    code: panel.code,
  } as unknown as SurfaceScope;
  const issues = () => areaIssues(scope, read(), frames);
  const coarse = () => resolutionIssues(scope, read()).map(({ message }) => message);
  return { ...panel, surface, frames, read, issues, coarse };
}

const fit = () => userEvent.click(screen.getByRole("button", { name: "Vừa vùng in" }));
const coverButton = () => screen.queryByRole("button", { name: FILL_FACE_LABEL });
const middle = (w: { u0: number; u1: number }) => (w.u0 + w.u1) / 2;

describe("“Vừa vùng in” of an image on a cup printed in frames", () => {
  const safe = { safeSideMm: 5, safeTopMm: 8, safeBottomMm: 2 };
  it.each<[string, Partial<PrintOption>, Partial<ImageElement>]>([
    ["flat", {}, {}],
    ["bent around the cup", {}, { wrap: true }],
    ["inside the safe lines", safe, {}],
    ["bent, inside the safe lines", safe, { wrap: true }],
    ["in a low frame", { frameHeightMm: 30 }, {}],
    ["taller than wide", {}, { widthMm: 20, heightMm: 60 }],
  ])("one side, %s: fills the frame and passes the print-area check", async (_, over, image) => {
    const h = barOver({ printLayout: "ONE_SIDE", ...over }, 0, image);
    await fit();

    const { placement } = h.read();
    const [w] = h.frames.windows;
    expect(h.issues()).toEqual([]);
    expect(placement.u).toBeCloseTo(middle(w!), 6);
    // As large as the frame lets it: a little larger leaves the safe lines.
    const { side, top, bottom } = h.frames.safe;
    const across = (h.read().widthMm * placement.scale) / (w!.u1 - w!.u0 - 2 * side);
    const down = (h.read().heightMm * placement.scale) / (w!.v1 - w!.v0 - top - bottom);
    expect(Math.max(across, down)).toBeGreaterThan(0.8);
    expect(Math.max(across, down)).toBeLessThanOrEqual(1 + 1e-6);
  });

  it.each([
    ["Mặt trước", 0],
    ["Mặt sau", 1],
  ])("two sides: stays on the side it sits on (%s), whichever is open", async (_, side) => {
    const around = barOver({ printLayout: "TWO_SIDES" }, 0);
    const target = middle(around.frames.windows[side]!);
    act(() => {
      around.editor.apply((doc) => {
        const content = doc.surfaces[around.code]!;
        const elements = content.elements.map((el) => ({
          ...el,
          placement: { ...el.placement, u: target + 4 },
        }));
        return { ...doc, surfaces: { ...doc.surfaces, [around.code]: { ...content, elements } } };
      });
      around.editor.setFrameSide(side === 0 ? 1 : 0);
      around.editor.select("i");
    });
    await fit();
    expect(around.read().placement.u).toBeCloseTo(target, 6);
    expect(around.issues()).toEqual([]);
  });

  it("all round: still fits the whole print area", async () => {
    const h = barOver({ printLayout: "FULL_WRAP" }, 0);
    await fit();
    const { placement, heightMm } = h.read();
    expect(h.issues()).toEqual([]);
    expect(heightMm * placement.scale).toBeGreaterThan(60);
  });
});

describe("on a cup printed all round, whose ends are glued", () => {
  const glued: Partial<PrintOption> = {
    printLayout: "FULL_WRAP",
    seamMode: "GLUE",
    seamGapMm: 13,
  };

  it("“Vừa vùng in” fills what lies between the strips of the seam, and no more", async () => {
    const h = barOver(glued, 0, { widthMm: 120, heightMm: 20, wrap: true });
    const seam = h.frames.seam!;
    await fit();
    const { placement, widthMm } = h.read();
    expect(h.issues()).toEqual([]);
    expect(placement.u).toBeCloseTo((seam.from + seam.to) / 2, 6);
    expect((widthMm * placement.scale) / (seam.to - seam.from)).toBeGreaterThan(0.8);
  });

  it("a place pointed at on the strip is the one beside it", () => {
    const { services, surface, frames } = barOver(glued, 0);
    const [u0, u1] = surface.uRange;
    expect(nearestOpenPoint(services, surface, { u: u0 + 1, v: 50 })).toEqual({
      u: frames.seam!.from,
      v: 50,
    });
    expect(nearestOpenPoint(services, surface, { u: u1, v: 50 }).u).toBeCloseTo(frames.seam!.to, 6);
  });
});

describe("“Phủ kín mặt in” of an image", () => {
  it("covers a whole face of a box, whatever the picture's proportions", async () => {
    const h = barOver({ printLayout: "FULL_WRAP" }, 0, {}, boxM);
    await userEvent.click(coverButton()!);

    const { placement } = h.read();
    expect([placement.u, placement.v, placement.rotationDeg]).toEqual([100, 75, 0]);
    const corners = elementOutline(h.read(), h.surface, sizer(h.read()));
    const xs = corners.map(({ x }) => x);
    const ys = corners.map(({ y }) => y);
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(200);
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(Math.max(...ys)).toBeGreaterThan(150);
    expect(h.issues()).toEqual([]);
  });

  it("goes all round a cup, over its seam, and is a background to the check", async () => {
    const h = barOver({ printLayout: "FULL_WRAP", seamMode: "GLUE", seamGapMm: 13 }, 0);
    await userEvent.click(coverButton()!);
    expect(h.read().wrap).toBe(true);
    expect(h.issues()).toEqual([]);
  });

  it.each([
    ["ONE_SIDE", 0],
    ["TWO_SIDES", 1],
  ])(
    "fills the frame of a cup with a picture drawn on the blank template: %s",
    async (layout, side) => {
      const bare = barOver({ printLayout: layout }, 0);
      const window = bare.frames.windows[side]!;
      cleanup();
      // Drawn on the frame's own page and exported at 96 DPI: whole pixels, so not quite its proportions.
      const [widthPx, heightPx] = [window.u1 - window.u0, window.v1 - window.v0].map((mm) =>
        Math.round((mm * 96) / 25.4),
      );
      const image = { widthMm: widthPx! / 10, heightMm: heightPx! / 10 };
      const h = barOver({ printLayout: layout, bleedMm: 0 }, middle(window), image);
      await userEvent.click(coverButton()!);

      const { placement, heightMm } = h.read();
      expect(placement.u).toBeCloseTo(middle(window), 6);
      expect(heightMm * placement.scale).toBeGreaterThan(window.v1 - window.v0 - 1);
      expect(h.issues()).toEqual([]);
    },
  );

  /** A cup that is not tapered: its wall is a rectangle, printed right up to the gap where its ends meet. */
  const straightCup: CustomizationTemplate = {
    ...cup12oz,
    model: { ...cup12oz.model, bottomDiameterMm: 90, topDiameterMm: 90 } as typeof cup12oz.model,
  };
  const gap: Partial<PrintOption> = { printLayout: "FULL_WRAP", seamMode: "GAP", seamGapMm: 10 };
  const glued: Partial<PrintOption> = { ...gap, seamMode: "GLUE" };
  it.each<[string, Partial<PrintOption>, CustomizationTemplate]>([
    ["a face of a box", { printLayout: "FULL_WRAP" }, boxM],
    ["the whole wall of a cup, over its seam", glued, cup12oz],
    ["the wall of a straight cup, over its gap", gap, straightCup],
    ["a frame of a cup", { printLayout: "ONE_SIDE", bleedMm: 0 }, cup12oz],
  ])(
    "passes every check with a picture of just the pixels the template asks for: %s",
    async (...given) => {
      const [, over, template] = given;
      const { minDpi, model } = template;
      const rules = { ...SCREEN_3, frameWidthMm: 60, ...over };
      const [sheet] = blankSheets(
        createSurfaces(template),
        { kind: model.kind, leastDpi: minDpi },
        rules,
        (code) => code,
      );
      const { widthPx, heightPx } = sheet!;
      const picture = {
        naturalWidthPx: widthPx,
        naturalHeightPx: heightPx,
        widthMm: widthPx / 100,
        heightMm: heightPx / 100,
      };
      const h = barOver(over, 0, picture, template);
      await userEvent.click(coverButton()!);
      expect(h.read().widthMm * h.read().placement.scale).toBeGreaterThan(sheet!.widthMm - 0.2);
      expect(h.issues()).toEqual([]);
      expect(h.coarse()).toEqual([]);
    },
  );

  it("passes on a flat face at 300 DPI too, in the whole pixels a program rounds it down to", async () => {
    const [widthPx, heightPx] = [200, 150].map((mm) => Math.floor((mm / 25.4) * 300));
    const picture = {
      naturalWidthPx: widthPx!,
      naturalHeightPx: heightPx!,
      widthMm: widthPx! / 100,
      heightMm: heightPx! / 100,
    };
    const h = barOver({ printLayout: "FULL_WRAP" }, 100, picture, boxM);
    await userEvent.click(coverButton()!);
    // Nobody sees a hair of a tenth of a millimetre at the cut.
    expect(h.read().widthMm * h.read().placement.scale).toBeGreaterThan(199.8);
    expect(h.issues()).toEqual([]);
    expect(h.coarse()).toEqual([]);
  });

  it("still covers the face, and says so, with a picture that is too coarse for it", async () => {
    const h = barOver(
      { printLayout: "FULL_WRAP" },
      100,
      { naturalWidthPx: 1000, naturalHeightPx: 750, widthMm: 40, heightMm: 30 },
      boxM,
    );
    await userEvent.click(coverButton()!);
    expect(h.read().widthMm * h.read().placement.scale).toBeGreaterThan(200);
    expect(h.coarse()).toEqual([expect.stringContaining("127 DPI")]);
  });

  it("is not offered in a cup's frame for a picture that would reach past it", () => {
    barOver({ printLayout: "ONE_SIDE", bleedMm: 0 }, 0, { widthMm: 60, heightMm: 20 });
    expect(coverButton()).not.toBeInTheDocument();
  });
});
