import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { placeImage } from "../components/studio/image-actions";
import { frameOf, openFrameBox } from "../components/studio/safe-fit";
import { placeShape, setShapeBase } from "../components/studio/shape-actions";
import { ShapeToolPanel } from "../components/studio/shape-tool-panel";
import { choiceFrames } from "../components/studio/studio-paint";
import { DEFAULT_PRESET, placeText, placeTextStyle } from "../components/studio/text-actions";
import {
  BASE_SHAPES,
  MAX_ELEMENTS_PER_SURFACE,
  resolveShortcut,
  type ShapeElement,
} from "../engine";
import { cup12oz, shapeEl, sizer } from "../engine/__tests__/fixtures";
import { areaIssues } from "../engine/preflight/rules/area";
import type { SurfaceScope } from "../engine/preflight/types";
import type { PrintOption } from "../print-option-schema";
import type { ArtworkItem } from "../schemas-artwork";
import type { DesignAsset, LibraryText } from "../types";
import { artwork, fillsOf, renderArtworkPanel, SCREEN_3 } from "./artwork-harness";
import { designBackend } from "./design-backend";

beforeEach(async () => {
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

type Panel = ReturnType<typeof renderArtworkPanel>;
const elementsOf = ({ editor, code }: Panel) =>
  editor.store.getState().document.surfaces[code]!.elements;
const open = (options: Parameters<typeof renderArtworkPanel>[1] = {}) =>
  renderArtworkPanel(<ShapeToolPanel />, { option: SCREEN_3, ...options });
const ring = artwork("ELEMENT", "Vòng tròn");
/** As tall for its width as the library's take-away cup. */
const tall: ArtworkItem = { ...ring, width: 467.4 };

/** What the print-area check says of every element of the open face. */
function issuesOf(panel: Panel) {
  const { services, code } = panel;
  const surface = services.surfaces.byCode[code]!;
  const scope = { input: { sizer }, surface, code } as unknown as SurfaceScope;
  const frames = choiceFrames(services, surface);
  return elementsOf(panel).flatMap((el) => areaIssues(scope, el, frames));
}

describe("the Hình tool", () => {
  it("adds the picked drawing at a third of the face, in the colours of its thumbnail, selected", async () => {
    const panel = open();
    const button = await screen.findByRole("button", { name: "Khung hai lớp" });
    const colors = fillsOf("Khung hai lớp");
    await userEvent.click(button);
    const [shape] = elementsOf(panel) as [ShapeElement];
    const surface = panel.services.surfaces.byCode[panel.code]!;
    const [u0, u1] = surface.uRange;
    expect(shape).toMatchObject({ type: "shape", name: "Khung hai lớp", colors });
    expect(shape.widthMm).toBeCloseTo((u1 - u0) / 3, 4);
    expect(shape.heightMm).toBeCloseTo(shape.widthMm * 0.6, 4);
    expect(shape.placement.u).toBeCloseTo((u0 + u1) / 2, 4);
    expect(shape.wrap).toBeUndefined();
    expect(shape.base).toBeUndefined();
    const state = panel.editor.store.getState();
    expect(state).toMatchObject({ selectedId: shape.id, tool: "select" });
    expect(state.document.library).toHaveProperty(shape.drawing);
    expect(panel.announce).toHaveBeenCalledWith("Đã thêm hình");
    panel.editor.undo();
    expect(elementsOf(panel)).toEqual([]);
    expect(panel.editor.store.getState().canUndo).toBe(false);
  });

  it("says when the face is full", async () => {
    const elements = Array.from({ length: MAX_ELEMENTS_PER_SURFACE }, (_, i) => shapeEl(`s${i}`));
    const panel = open({ content: { elements } });
    await userEvent.click(await screen.findByRole("button", { name: "Vòng tròn" }));
    expect(screen.getByRole("alert")).toHaveTextContent("đủ số phần tử tối đa");
    expect(elementsOf(panel)).toHaveLength(MAX_ELEMENTS_PER_SURFACE);
  });

  it("adds nothing that would make the design too large", () => {
    const panel = open();
    const heavy = "M 0 0" + " L 100.1 100.1".repeat(4000) + " Z";
    const big = (i: number): ArtworkItem => ({
      ...ring,
      key: i.toString(16).padStart(64, "0"),
      shapes: [{ slot: 0, rule: "nonzero", d: heavy }],
    });
    const results = Array.from({ length: 18 }, (_, i) =>
      placeShape(panel.services, { item: big(i), colors: ["#1F4D3A"] }),
    );
    expect(results.slice(0, 17)).toEqual(Array(17).fill("ok"));
    expect(results[17]).toBe("too-large");
    expect(elementsOf(panel)).toHaveLength(17);
  });

  it("opens with H", () => {
    const key = { key: "h", ctrlKey: false, metaKey: false, shiftKey: false };
    expect(resolveShortcut(key)).toEqual({ action: "tool", tool: "shape" });
    expect(resolveShortcut({ ...key, ctrlKey: true })).toBeNull();
  });
});

describe("where new content goes on a cup", () => {
  const cup = (over: Partial<PrintOption>) =>
    open({ template: cup12oz, option: { ...SCREEN_3, frameWidthMm: 60, ...over } });
  const oneSide = { printLayout: "ONE_SIDE" };
  const twoSides = { printLayout: "TWO_SIDES" };
  const cases: [string, Partial<PrintOption>, number][] = [
    ["all round", { printLayout: "FULL_WRAP" }, 0],
    ["one side", oneSide, 0],
    ["one side with safe lines", { ...oneSide, safeSideMm: 5, safeTopMm: 8, safeBottomMm: 2 }, 0],
    ["one side in a low frame", { ...oneSide, frameHeightMm: 30 }, 0],
    ["two sides, Mặt trước", twoSides, 0],
    ["two sides, Mặt sau", twoSides, 1],
  ];
  const image: DesignAsset = {
    assetId: "asset",
    designId: "design",
    originalName: "logo.png",
    contentType: "image/png",
    widthPx: 467,
    heightPx: 1000,
    sizeBytes: 1000,
    checksum: "c".repeat(64),
    storedAt: "2026-12-23T00:00:00Z",
  };
  const style: Pick<LibraryText, "text" | "style"> = {
    text: "Cà phê rang xay mỗi ngày",
    style: {
      fontCode: "be-vietnam-pro",
      sizePt: 60,
      color: "#111111",
      align: "center",
      bold: false,
      italic: false,
      letterSpacingEm: 0,
      lineHeight: 1.2,
    },
  };

  it.each(cases)("%s: in the open frame, passing the print-area check", (_, option, side) => {
    const panel = cup(option);
    panel.editor.setFrameSide(side);
    const services = { ...panel.services, servedFontCodes: null, prefillImageInks: vi.fn() };
    const surface = services.surfaces.byCode[panel.code]!;
    expect(placeShape(services, { item: tall, colors: ["#1F4D3A"] })).toBe("ok");
    expect(placeImage(services, image)).toBe(true);
    expect(placeText(services, DEFAULT_PRESET)).not.toBeNull();
    expect(placeTextStyle(services, style)).not.toBeNull();

    expect(issuesOf(panel)).toEqual([]);
    const window = choiceFrames(services, surface)!.windows[side]!;
    for (const { placement } of elementsOf(panel)) {
      expect(placement.u).toBeGreaterThan(window.u0);
      expect(placement.u).toBeLessThan(window.u1);
    }
    const [shape] = elementsOf(panel) as [ShapeElement];
    expect(shape.wrap).toBe(true);
    expect(shape.heightMm / shape.widthMm).toBeCloseTo(1000 / 467.4, 6);
    expect(frameOf(shape).width).toBeLessThanOrEqual((window.u1 - window.u0) / 3 + 1e-9);
  });

  it.each(cases)("%s: a new shape leaves room for any base under it", (_, option, side) => {
    const panel = cup(option);
    panel.editor.setFrameSide(side);
    placeShape(panel.services, { item: tall, colors: ["#1F4D3A"] });
    const [shape] = elementsOf(panel) as [ShapeElement];
    for (const form of BASE_SHAPES) {
      setShapeBase(panel.editor, shape.id, { shape: form, color: "#FFFFFF" });
      expect([form, issuesOf(panel)]).toEqual([form, []]);
    }
  });

  it("a dropped image goes to the frame it is dropped on, whichever is open", () => {
    const panel = cup(twoSides);
    const services = { ...panel.services, prefillImageInks: vi.fn() };
    const surface = services.surfaces.byCode[panel.code]!;
    const back = choiceFrames(services, surface)!.windows[1]!;
    placeImage(services, image, { u: back.u0 + 1, v: openFrameBox(services, surface).v });
    const [dropped] = elementsOf(panel);
    expect(dropped!.placement.u).toBeGreaterThan(back.u0);
    expect(issuesOf(panel)).toEqual([]);
  });
});
