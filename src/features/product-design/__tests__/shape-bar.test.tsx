import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { BAR_SECTIONS, ContextBar } from "../components/studio/context-bar";
import { normalizeInks, type ShapeElement } from "../engine";
import { cup12oz, shapeEl, textEl } from "../engine/__tests__/fixtures";
import { renderArtworkPanel, SCREEN_3 } from "./artwork-harness";

beforeEach(() => {
  signIn();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => signOut());

const [GREEN, GOLD, RED] = ["#1F4D3A", "#C98D4E", "#DC2626"] as const;

function openBar(
  shape: Partial<ShapeElement> = {},
  options: Parameters<typeof renderArtworkPanel>[1] = {},
) {
  const elements = [shapeEl("s", shape), ...(options.content?.elements ?? [])];
  const panel = renderArtworkPanel(<ContextBar sections={BAR_SECTIONS} />, {
    option: SCREEN_3,
    ...options,
    content: { ...options.content, elements },
  });
  act(() => panel.editor.select("s"));
  const state = () => panel.editor.store.getState();
  return {
    ...panel,
    shape: () => state().document.surfaces[panel.code]!.elements[0] as ShapeElement,
    inks: () => normalizeInks(state().document).print!.inks.map((ink) => ink.hex),
    undoOnce: () => {
      act(() => panel.editor.undo());
      expect(state().canUndo).toBe(false);
    },
  };
}
const tick = () => screen.getByRole("checkbox", { name: "Miếng lót" });
const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("the bar of a library shape", () => {
  it("recolours each slot, one undo step each", async () => {
    const bar = openBar();
    expect(button(`Màu 1, ${GREEN}`)).toBeInTheDocument();
    await userEvent.click(button(`Màu 2, ${GOLD}`));
    await userEvent.click(await screen.findByRole("button", { name: `Đỏ ${RED}` }));
    expect(bar.shape().colors).toEqual([GREEN, RED]);
    expect(bar.inks()).toEqual([GREEN, RED]);
    bar.undoOnce();
    expect(bar.shape().colors).toEqual([GREEN, GOLD]);
  });

  it("has no base until ticked; ticked, its colour and six forms; unticked, its ink goes", async () => {
    const bar = openBar();
    expect(tick()).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /miếng lót/i })).not.toBeInTheDocument();

    await userEvent.click(tick());
    const { base } = bar.shape();
    expect(base?.shape).toBe("circle");
    expect([GREEN, GOLD]).not.toContain(base?.color);
    expect(button(`Màu miếng lót, ${base!.color}`)).toBeInTheDocument();

    await userEvent.click(button("Dạng miếng lót, Tròn"));
    expect(
      (await screen.findAllByRole("radio")).map((r) => r.closest("label")?.textContent),
    ).toEqual(["Tròn", "Bầu dục", "Vuông", "Vuông bo góc", "Lục giác", "Nhãn răng cưa"]);
    await userEvent.click(screen.getByRole("radio", { name: "Lục giác" }));
    expect(bar.shape().base).toEqual({ shape: "hexagon", color: base!.color });
    await userEvent.keyboard("{Escape}");

    await userEvent.click(tick());
    expect(bar.shape().base).toBeUndefined();
    expect(bar.inks()).toEqual([GREEN, GOLD]);
  });

  it("closes the tick with the reason where no colour is left", () => {
    // Kraft takes no free white, and the text has the third colour — the shape's own.
    openBar(
      { colors: [GREEN, GOLD] },
      {
        option: { ...SCREEN_3, maxColours: 2 },
        content: { elements: [textEl("t", { color: GREEN })] },
      },
    );
    expect(tick()).toBeDisabled();
    expect(tick()).toHaveAccessibleDescription("Hết chỗ cho một màu nữa: in lụa tối đa 2 màu.");
  });

  it("is the ink of a design in one ink, or bare paper in it", async () => {
    const bar = openBar({ colors: [GREEN, GREEN] }, { template: cup12oz, oneInk: "#000000" });
    await userEvent.click(tick());
    expect(bar.shape().base).toEqual({ shape: "circle", color: "#000000" });
  });

  it("is not there on kraft in one ink, where no white would part it from the drawing", () => {
    openBar({}, { oneInk: "#000000" });
    expect(tick()).toBeDisabled();
    expect(tick()).toHaveAccessibleDescription("Không có miếng lót khi in 1 màu trên giấy này.");
  });

  it("flips it, and bends it only on a cup's curved wall", async () => {
    const bar = openBar();
    await userEvent.click(button("Lật ngang"));
    expect(bar.shape()).toMatchObject({ flipX: true, flipY: false });
    await userEvent.click(button("Lật dọc"));
    expect(bar.shape().flipY).toBe(true);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("has the bend on a cup", async () => {
    const bar = openBar({ wrap: true }, { template: cup12oz });
    await userEvent.click(screen.getByRole("switch", { name: "Uốn theo thân ly" }));
    expect(bar.shape().wrap).toBeUndefined();
    expect(button("Độ mờ")).toBeInTheDocument();
  });

  it("keeps a locked shape as it is", () => {
    openBar({ locked: true });
    expect(tick()).toBeDisabled();
    expect(button(/^Màu 1/)).toBeDisabled();
    expect(button("Lật ngang")).toBeDisabled();
  });
});
