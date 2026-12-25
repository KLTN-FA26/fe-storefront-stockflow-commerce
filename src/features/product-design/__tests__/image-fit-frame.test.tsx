import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { signIn, signOut } from "@/test/render";

import { BAR_SECTIONS, ContextBar } from "../components/studio/context-bar";
import { RemoveBackgroundProvider } from "../components/studio/remove-background";
import { choiceFrames } from "../components/studio/studio-paint";
import type { ImageElement } from "../engine";
import { cup12oz, imageEl, sizer } from "../engine/__tests__/fixtures";
import { areaIssues } from "../engine/preflight/rules/area";
import type { SurfaceScope } from "../engine/preflight/types";
import type { PrintOption } from "../print-option-schema";
import { renderArtworkPanel, SCREEN_3 } from "./artwork-harness";

beforeEach(() => signIn());
afterEach(() => signOut());

/** The bar over a cup printed as `over` says, with one image centred at `u`, selected. */
function barOver(over: Partial<PrintOption>, u: number, image: Partial<ImageElement> = {}) {
  const base = imageEl("i", { widthMm: 36, heightMm: 20, ...image });
  const element = { ...base, placement: { ...base.placement, u } };
  const panel = renderArtworkPanel(
    <RemoveBackgroundProvider>
      <ContextBar sections={BAR_SECTIONS} />
    </RemoveBackgroundProvider>,
    {
      template: cup12oz,
      option: { ...SCREEN_3, frameWidthMm: 60, ...over },
      content: { elements: [element] },
    },
  );
  act(() => panel.editor.select("i"));
  const surface = panel.services.surfaces.byCode[panel.code]!;
  const frames = choiceFrames(panel.services, surface)!;
  const read = () =>
    panel.editor.store.getState().document.surfaces[panel.code]!.elements[0] as ImageElement;
  const issues = () =>
    areaIssues(
      { input: { sizer }, surface, code: panel.code } as unknown as SurfaceScope,
      read(),
      frames,
    );
  return { ...panel, surface, frames, read, issues };
}

const fit = () => userEvent.click(screen.getByRole("button", { name: "Vừa vùng in" }));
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
