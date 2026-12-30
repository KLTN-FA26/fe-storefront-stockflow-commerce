import { act, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import {
  clampPlacement,
  elementOutline,
  emptyDocument,
  type DesignElement,
  type TextElement,
} from "../engine";
import { bagM, cup12oz, textEl } from "../engine/__tests__/fixtures";
import { elementsOf, renderBar } from "./context-bar-harness";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

const env = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: env.push, replace: vi.fn() }),
}));

// Each test renders the whole studio: well over 5 s in a loaded full run.
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  signIn();
  // jsdom has no canvas: `getContext` logs "not implemented" before answering null.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
  sizeTheStage();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

/**
 * jsdom lays nothing out: give the stage viewport a size (and a ResizeObserver that reports it)
 * so the stage has a scale and the overlay is drawn in screen px from the top-left at (0, 0).
 */
function sizeTheStage(width = 900, height = 700) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe() {
        this.callback([], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(height);
}

/** The overlay and a mapper from surface (u, v) to the screen px pointer events carry. */
function overlayOf(services: { current?: StudioServices }) {
  const svg = document.querySelector<SVGSVGElement>("svg[data-stage-overlay]");
  if (!svg) throw new Error("No stage overlay");
  const surface = services.current!.surfaces.byCode.BODY!;
  const width = Number(svg.getAttribute("viewBox")!.split(" ")[2]);
  const k = width / surface.flatBounds.width;
  const toScreen = (u: number, v: number) => {
    const { x, y } = surface.toFlat(u, v);
    return { clientX: (x - surface.flatBounds.x) * k, clientY: (y - surface.flatBounds.y) * k };
  };
  const handles = (kind: string) => svg.querySelectorAll(`[data-handle="${kind}"]`);
  /** Where a handle is drawn (its last shape: the visible square or dot), in screen px. */
  const handleAt = (kind: "scale" | "rotate", index = 0) => {
    const shape = handles(kind)[index]!.lastElementChild!;
    const attr = (name: string) => Number(shape.getAttribute(name));
    return shape.tagName === "rect"
      ? { clientX: attr("x") + attr("width") / 2, clientY: attr("y") + attr("height") / 2 }
      : { clientX: attr("cx"), clientY: attr("cy") };
  };
  /**
   * What a browser's hit test would hand the press at `coords`: the topmost painted shape there
   * (the transparent handle hit circles are drawn over the element), else the layer itself.
   */
  const targetAt = ({ clientX: x, clientY: y }: { clientX: number; clientY: number }) => {
    const shapes = [...svg.querySelectorAll("circle, rect")].reverse();
    const num = (el: Element, name: string) => Number(el.getAttribute(name));
    const hit = shapes.find((el) =>
      el.tagName === "circle"
        ? Math.hypot(x - num(el, "cx"), y - num(el, "cy")) <= num(el, "r")
        : x >= num(el, "x") &&
          x <= num(el, "x") + num(el, "width") &&
          y >= num(el, "y") &&
          y <= num(el, "y") + num(el, "height"),
    );
    return hit ?? svg;
  };
  return { svg, surface, k, toScreen, handles, handleAt, targetAt };
}

const nextFrame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

const part = (id: string, u: number, v: number, overrides: Partial<TextElement> = {}) =>
  textEl(id, {
    name: "Cảm ơn bạn",
    groupId: "g",
    content: id,
    placement: { u, v, rotationDeg: 0, scale: 1 },
    ...overrides,
  });
const THANKS = [part("Cảm ơn", 100, 45, { color: "#D23B3B" }), part("bạn", 110, 65)];

async function openCup(elements: DesignElement[]) {
  const { store } = await designBackend();
  const document = {
    ...emptyDocument(cup12oz),
    surfaces: { BODY: { background: { kind: "none" as const }, elements } },
  };
  const designId = await draftIn(store, STUDIO_PRODUCTS.cup, document, "Ly thử");
  const seen: { current?: StudioServices } = {};
  renderWithProviders(
    <DesignStudio
      designId={designId}
      fonts={TEST_FONTS}
      onServices={(services) => {
        seen.current = services;
      }}
    />,
  );
  await screen.findByRole("group", { name: /^Khung vẽ/ }, { timeout: 4000 });
  return seen;
}

type Seen = Awaited<ReturnType<typeof openCup>>;
const state = (seen: Seen) => seen.current!.editor.store.getState();
const texts = (seen: Seen) => state(seen).document.surfaces.BODY!.elements as TextElement[];
const selection = (seen: Seen) => [state(seen).selectedId, state(seen).groupSelected];
const placements = (seen: Seen) => texts(seen).map(({ placement: { u, v } }) => ({ u, v }));
const undo = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: "Hoàn tác (Ctrl+Z)" }));

async function drag(
  user: UserEvent,
  seen: Seen,
  from: [number, number],
  ...to: [number, number][]
) {
  const { toScreen, targetAt } = overlayOf(seen);
  await user.pointer({
    keys: "[MouseLeft>]",
    target: targetAt(toScreen(...from)),
    coords: toScreen(...from),
  });
  for (const at of to) {
    await user.pointer({ coords: toScreen(...at) });
    await nextFrame();
  }
  await user.pointer({ keys: "[/MouseLeft]" });
}

describe("a group of texts on the stage (docs 12 BR-28)", () => {
  it("drags whole by any of its texts, as one undo step", async () => {
    const user = userEvent.setup();
    const seen = await openCup(THANKS);
    await drag(user, seen, [110, 65], [140, 70]);
    expect(selection(seen)).toEqual(["bạn", true]);
    const [a, b] = placements(seen);
    expect(b!.v - a!.v).toBeCloseTo(20, 6);
    expect(b!.u).toBeGreaterThan(125);
    await undo(user);
    expect(placements(seen)).toEqual([
      { u: 100, v: 45 },
      { u: 110, v: 65 },
    ]);
    expect(selection(seen)).toEqual(["bạn", true]);
  });

  it("stops at the edge as one: no text is held back by itself", async () => {
    const user = userEvent.setup();
    const seen = await openCup(THANKS);
    const { surface } = overlayOf(seen);
    await drag(user, seen, [110, 65], [110, 400]);
    const [a, b] = placements(seen);
    expect(b!.v - a!.v).toBeCloseTo(20, 6);
    // The middle of the group is what stays on the surface.
    const middle = { ...THANKS[0]!.placement, v: (a!.v + b!.v) / 2 };
    expect(clampPlacement(middle, surface).v).toBeCloseTo(middle.v, 1);
    expect(b!.v).toBeGreaterThan(clampPlacement({ ...middle, v: 1e6 }, surface).v);
  });

  it("a click picks one text; Escape goes back to the group, then to nothing", async () => {
    const user = userEvent.setup();
    const seen = await openCup(THANKS);
    await drag(user, seen, [100, 45]);
    expect(selection(seen)).toEqual(["Cảm ơn", false]);
    expect(document.querySelector("[data-group-outline]")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(selection(seen)).toEqual(["Cảm ơn", true]);
    expect(document.querySelector("[data-group-outline]")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(selection(seen)).toEqual([null, false]);
  });

  it("deletes one text and leaves the other loose; undo gives the group back", async () => {
    const user = userEvent.setup();
    const seen = await openCup(THANKS);
    await drag(user, seen, [110, 65]);
    await user.keyboard("{Delete}");
    expect(texts(seen).map((el) => [el.id, el.groupId])).toEqual([["Cảm ơn", undefined]]);
    await undo(user);
    expect(texts(seen).map((el) => el.groupId)).toEqual(["g", "g"]);
    await drag(user, seen, [100, 45], [120, 45]);
    expect(selection(seen)).toEqual(["Cảm ơn", true]);
    // Undone past the drag, a text that is no longer in a group is not "the group" either.
    await user.keyboard("{Delete}");
    expect(texts(seen)).toEqual([]);
    expect(selection(seen)).toEqual([null, false]);
  });

  it("scales every text and the gaps between them from a corner", async () => {
    const user = userEvent.setup();
    const seen = await openCup(THANKS);
    act(() => seen.current!.editor.select("bạn", { group: true }));
    const { handleAt, targetAt } = overlayOf(seen);
    const corner = handleAt("scale", 2);
    await user.pointer({ keys: "[MouseLeft>]", target: targetAt(corner), coords: corner });
    await user.pointer({ coords: { clientX: corner.clientX + 40, clientY: corner.clientY + 40 } });
    await nextFrame();
    await user.pointer({ keys: "[/MouseLeft]" });
    const [a, b] = texts(seen);
    const k = a!.placement.scale;
    expect(k).toBeGreaterThan(1.05);
    expect(b!.placement.scale).toBeCloseTo(k, 9);
    expect(b!.placement.v - a!.placement.v).toBeCloseTo(20 * k, 6);
  });

  it("holds still when one of its texts is locked", async () => {
    const user = userEvent.setup();
    const seen = await openCup([THANKS[0]!, { ...THANKS[1]!, locked: true }]);
    const before = placements(seen);
    await drag(user, seen, [100, 45], [140, 60]);
    expect(placements(seen)).toEqual(before);
  });

  it("typing in a left-aligned text keeps its left edge", async () => {
    const user = userEvent.setup();
    const seen = await openCup([part("Cảm", 100, 45, { align: "left" }), THANKS[1]!]);
    const left = () => {
      const el = texts(seen)[0]!;
      const { surface } = overlayOf(seen);
      // Its top left corner on the flat print sheet.
      const [top] = elementOutline(el, surface, seen.current!.sizer(el));
      return top!;
    };
    const before = left();
    const { toScreen, targetAt } = overlayOf(seen);
    const at = toScreen(100, 45);
    await user.pointer([{ keys: "[MouseLeft][MouseLeft]", target: targetAt(at), coords: at }]);
    const field = await screen.findByRole("textbox", { name: "Nội dung chữ" });
    // The caret stands where the canvas under the field draws the letters.
    expect(field.style.textRendering).toMatch(/^geometricprecision$/i);
    await user.type(field, " ơn nhiều");
    expect(texts(seen)[0]!.content).toBe("Cảm ơn nhiều");
    expect(left().x).toBeCloseTo(before.x, 6);
    expect(left().y).toBeCloseTo(before.y, 6);
    expect(texts(seen)[1]!.placement).toEqual(THANKS[1]!.placement);
  });
});

describe("a group of texts in the layers", () => {
  const option = (name: string | RegExp) => screen.getByRole("option", { name });
  const names = () => screen.getAllByRole("option").map((o) => o.textContent);

  it("is one line that opens into its texts, and moves past a layer whole", async () => {
    const user = userEvent.setup();
    const seen = await openCup([...THANKS, textEl("x", { content: "Rời" })]);
    await user.click(screen.getByRole("button", { name: "Lớp" }));
    expect(names()).toEqual(["Chữ: Rời", expect.stringMatching(/^Nhóm chữ: Cảm ơn bạn/)]);

    await user.click(option(/^Nhóm chữ/));
    expect(selection(seen)).toEqual(["Cảm ơn", true]);
    const choose = async (name: string) => {
      await user.click(screen.getByRole("button", { name: "Thao tác với Nhóm chữ: Cảm ơn bạn" }));
      await user.click(await screen.findByRole("menuitem", { name }));
    };
    await choose("Đưa lên");
    expect(texts(seen).map((el) => el.id)).toEqual(["x", "Cảm ơn", "bạn"]);
    await choose("Khóa");
    expect(texts(seen).map((el) => el.locked)).toEqual([false, true, true]);

    act(() => screen.getByRole("listbox").focus());
    await user.keyboard("{ArrowRight}");
    expect(names()).toHaveLength(4);
    await user.keyboard("{ArrowDown}");
    expect(selection(seen)).toEqual(["bạn", false]);
    await user.keyboard("{ArrowLeft}");
    expect(selection(seen)).toEqual(["bạn", true]);
    expect(names()).toHaveLength(2);
  });
});

describe("a group of texts in the bar", () => {
  const RED = "#D23B3B";
  const two = [
    part("Cảm ơn", 100, 90, { color: RED }),
    part("bạn", 110, 120, { color: "#111111", outline: { color: RED, widthMm: 0.4 } }),
  ];
  const renderGroup = (elements: DesignElement[] = two) => {
    const h = renderBar(elements, { template: bagM });
    act(() => h.editor.select(elements[0]!.id, { group: true }));
    return h;
  };

  it("changes a colour wherever the group uses it, in one undo step", async () => {
    const user = userEvent.setup();
    const h = renderGroup();
    await user.click(screen.getByRole("button", { name: `Màu 1, ${RED}` }));
    const hex = await screen.findByRole("textbox");
    await user.clear(hex);
    await user.type(hex, "#1F9D55{Enter}");
    const [a, b] = elementsOf(h) as TextElement[];
    expect([a!.color, b!.color, b!.outline?.color]).toEqual(["#1F9D55", "#111111", "#1F9D55"]);
    act(() => h.editor.undo());
    expect((elementsOf(h) as TextElement[])[1]!.outline?.color).toBe(RED);
  });

  it("comes apart, and one text of it leads back to the group", async () => {
    const user = userEvent.setup();
    const h = renderGroup();
    act(() => h.editor.select("bạn"));
    await user.click(screen.getByRole("button", { name: "Chọn cả nhóm" }));
    expect(h.editor.store.getState().groupSelected).toBe(true);
    await user.click(screen.getByRole("button", { name: "Tách nhóm" }));
    expect((elementsOf(h) as TextElement[]).map((el) => el.groupId)).toEqual([
      undefined,
      undefined,
    ]);
    expect(h.editor.store.getState().groupSelected).toBe(false);
    expect(h.announce).toHaveBeenCalledWith("Đã tách nhóm chữ");
    expect(screen.queryByRole("button", { name: "Tách nhóm" })).not.toBeInTheDocument();
  });

  it("duplicates as a group of its own", async () => {
    const user = userEvent.setup();
    let n = 0;
    const h = renderGroup();
    vi.spyOn(h.editor, "newId").mockImplementation(() => `n${++n}`);
    await user.click(screen.getByRole("button", { name: "Nhân bản" }));
    const groups = (elementsOf(h) as TextElement[]).map((el) => el.groupId);
    expect(new Set(groups).size).toBe(2);
    expect(groups[2]).toBe(groups[3]);
    expect(h.editor.store.getState().groupSelected).toBe(true);
  });

  it("has no scale to type, which would add up at every digit", async () => {
    const user = userEvent.setup();
    renderGroup();
    await user.click(screen.getByRole("button", { name: "Vị trí" }));
    expect(await screen.findByLabelText("Góc xoay (°)")).toBeEnabled();
    expect(screen.queryByLabelText("Tỉ lệ (%)")).not.toBeInTheDocument();
  });
});
