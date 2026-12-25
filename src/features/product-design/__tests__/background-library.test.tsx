import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { pickPattern } from "../components/studio/background-actions";
import { BackgroundToolPanel } from "../components/studio/background-tool-panel";
import { normalizeInks, setBackground, type Background, type DesignLibrary } from "../engine";
import { cup12oz } from "../engine/__tests__/fixtures";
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
const stateOf = ({ editor }: Panel) => editor.store.getState();
const backgroundOf = (panel: Panel) => stateOf(panel).document.surfaces[panel.code]!.background;
const inksOf = (panel: Panel) =>
  normalizeInks(stateOf(panel).document).print!.inks.map((ink) => ink.hex);
const radio = (name: string) => screen.getByRole("radio", { name });
const tile = (name: string) => screen.findByRole("button", { name });
const open = (options: Parameters<typeof renderArtworkPanel>[1] = {}) =>
  renderArtworkPanel(<BackgroundToolPanel />, { option: SCREEN_3, ...options });
const dots = artwork("BACKGROUND", "Chấm bi");
const beans = artwork("BACKGROUND", "Hạt cà phê");
const stripes: Background = {
  kind: "pattern",
  drawing: artwork("BACKGROUND", "Kẻ sọc đôi").key,
  colors: ["#DC2626", "#2563EB"],
  scale: 60,
  rotationDeg: 45,
};

describe("the Nền panel", () => {
  it("offers the library under Họa tiết and changes nothing until a pattern is picked", async () => {
    const panel = open();
    expect(screen.queryByRole("region", { name: "Hình học" })).not.toBeInTheDocument();
    await userEvent.click(radio("Họa tiết"));
    expect(radio("Họa tiết")).toBeChecked();
    expect(await screen.findByRole("region", { name: "Hình học" })).toBeInTheDocument();
    expect(backgroundOf(panel)).toEqual({ kind: "none" });
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });

  it("puts the picked pattern on at once, as its thumbnail showed it, with its own copy of the drawing", async () => {
    const panel = open();
    await userEvent.click(radio("Họa tiết"));
    const button = await tile("Hạt cà phê");
    const shown = new Set(fillsOf("Hạt cà phê"));
    await userEvent.click(button);
    expect(backgroundOf(panel)).toEqual({
      kind: "pattern",
      drawing: beans.key,
      colors: [...shown],
      scale: 40,
      rotationDeg: 0,
    });
    expect(Object.keys(stateOf(panel).document.library!)).toEqual([beans.key]);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Màu nền họa tiết")).not.toBeInTheDocument();
    act(() => panel.editor.undo());
    expect(backgroundOf(panel)).toEqual({ kind: "none" });
    expect(radio("Không nền")).toBeChecked();
  });

  it("recolours one slot and lets the old colour go", async () => {
    const panel = open();
    await userEvent.click(radio("Họa tiết"));
    await userEvent.click(await tile("Kẻ sọc đôi"));
    const before = inksOf(panel);
    await userEvent.click(screen.getByRole("button", { name: /^Màu 2/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Đỏ #DC2626" }));
    expect(backgroundOf(panel)).toMatchObject({ colors: [before[0], "#DC2626"] });
    expect(inksOf(panel)).toEqual([before[0], "#DC2626"]);
  });

  it("sizes it from 15 to 120 mm and turns it from 0 to 180 degrees", async () => {
    const panel = open();
    await userEvent.click(radio("Họa tiết"));
    await userEvent.click(await tile("Chấm bi"));
    const size = screen.getByRole("slider", { name: "Cỡ họa tiết" });
    expect(size).toHaveAttribute("aria-valuemin", "15");
    expect(size).toHaveAttribute("aria-valuemax", "120");
    fireEvent.keyDown(size, { key: "End" });
    const turn = screen.getByRole("slider", { name: "Góc xoay" });
    expect(turn).toHaveAttribute("aria-valuemin", "0");
    fireEvent.keyDown(turn, { key: "End" });
    expect(backgroundOf(panel)).toMatchObject({ scale: 120, rotationDeg: 180 });
  });

  it("keeps the size and the angle when another pattern is picked", async () => {
    const panel = open();
    pickPattern(panel.services, {
      item: artwork("BACKGROUND", "Kẻ sọc đôi"),
      colors: ["#DC2626", "#2563EB"],
    });
    act(() => panel.editor.apply((doc) => setBackground(doc, panel.code, stripes)));
    await userEvent.click(await tile("Chấm bi"));
    // Its own green: the stripes' red and blue went with them.
    expect(backgroundOf(panel)).toEqual({
      ...stripes,
      drawing: dots.key,
      colors: dots.colours,
    });
    expect(inksOf(panel)).toEqual(dots.colours);
  });

  it("offers no pattern on a cup printed in frames", () => {
    open({ template: cup12oz, option: { ...SCREEN_3, printLayout: "ONE_SIDE" } });
    expect(radio("Họa tiết")).toBeDisabled();
    expect(radio("Màu")).toBeDisabled();
    expect(radio("Không nền")).toBeEnabled();
  });

  it("is closed while the design cannot be edited", async () => {
    const panel = open({ readOnly: true });
    for (const name of ["Không nền", "Màu", "Họa tiết"]) expect(radio(name)).toBeDisabled();
    expect(pickPattern(panel.services, { item: dots, colors: dots.colours })).toBe("ok");
    expect(backgroundOf(panel)).toEqual({ kind: "none" });
  });

  it("refuses a pattern that would make the design too large, and says so", async () => {
    const panel = open();
    // Every drawing in use weighs: hidden shapes of eighteen large ones.
    const d = `M 0 0${" L 100.1 100.1".repeat(4000)} Z`;
    const library: DesignLibrary = Object.fromEntries(
      Array.from({ length: 18 }, (_, i) => [
        i.toString(16).padStart(64, "0"),
        { name: `Mẫu ${i}`, width: 1000, height: 1000, shapes: [{ slot: 0, rule: "nonzero", d }] },
      ]),
    );
    act(() =>
      panel.editor.apply((doc) => ({
        ...doc,
        library,
        surfaces: {
          ...doc.surfaces,
          BACK: {
            background: { kind: "none" },
            elements: Object.keys(library).map((drawing, i) => ({
              id: `s${i}`,
              type: "shape" as const,
              name: "Mẫu",
              hidden: true,
              locked: false,
              opacity: 1,
              placement: { u: 0, v: 0, rotationDeg: 0, scale: 1 },
              drawing,
              colors: ["#1F4D3A" as const],
              widthMm: 10,
              heightMm: 10,
              flipX: false,
              flipY: false,
            })),
          },
        },
      })),
    );
    const before = stateOf(panel).document;
    await userEvent.click(radio("Họa tiết"));
    await userEvent.click(await tile("Chấm bi"));
    expect(
      within(screen.getByRole("alert")).getByText(/quá nhiều mẫu khác nhau/),
    ).toBeInTheDocument();
    expect(stateOf(panel).document).toBe(before);
  });
});
