import { act, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import type { DesignMockStore } from "@/lib/api/mock-fixtures/design-store";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import {
  addElement,
  emptyDocument,
  surfaceSnapTargets,
  type DesignElement,
  type PrintAreaCode,
} from "../engine";
import { cup12oz, imageEl, textEl } from "../engine/__tests__/fixtures";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

const env = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: env.push, replace: vi.fn() }),
}));

// Each test renders the whole studio and drives it with userEvent: over 5 s in a loaded full run.
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  env.push.mockReset();
  signIn();
  // jsdom has no canvas: `getContext` logs "not implemented" before answering null.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

/** On the 12oz cup body: `u` across the band, half-way down it. */
const at = (u: number, v = 55) => ({ placement: { u, v, rotationDeg: 0, scale: 1 } });
const logo = (overrides: Partial<Parameters<typeof imageEl>[1]> = {}) =>
  imageEl("logo", { ...at(100), widthMm: 30, heightMm: 30, ...overrides });
const coffee = (overrides: Partial<Parameters<typeof textEl>[1]> = {}) =>
  textEl("text", { content: "Cà phê", ...at(170), ...overrides });

/** A new 12oz cup draft whose body holds `elements` (bottom first). */
function cupDraft(studio: DesignMockStore, elements: DesignElement[]) {
  const document = {
    ...emptyDocument(cup12oz),
    surfaces: { BODY: { background: { kind: "none" as const }, elements } },
  };
  return draftIn(studio, STUDIO_PRODUCTS.cup, document, "Ly thử");
}

/** Renders the studio of `designId`; resolves once it is laid out, with its latest services. */
async function openStudio(designId: string) {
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

const elementOf = (
  services: { current?: StudioServices },
  id: string,
  code: PrintAreaCode = "BODY",
) =>
  services
    .current!.editor.store.getState()
    .document.surfaces[code]?.elements.find((element) => element.id === id);

/** Opens the layers panel from the rail (it toggles: not while it is open). */
const showLayers = (user: UserEvent) => user.click(screen.getByRole("button", { name: "Lớp" }));
/** The "⋯" of a layer, and one press on an action of its menu. */
const layerMenu = (layer: string) => screen.getByRole("button", { name: `Thao tác với ${layer}` });
async function layerAction(user: UserEvent, layer: string, action: string) {
  await user.click(layerMenu(layer));
  await user.click(await screen.findByRole("menuitem", { name: action }));
}
/** The "Vị trí" popover of the context bar: X, Y, rotation and scale. */
const openPosition = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: "Vị trí" }));
const option = (name: string | RegExp) => screen.getByRole("option", { name });
const layerNames = () => screen.getAllByRole("option").map((o) => o.textContent);
const stage = () => screen.getByRole("group", { name: "Khung vẽ Thân ly" });
const undoButton = () => screen.getByRole("button", { name: "Hoàn tác (Ctrl+Z)" });
const numberIn = (label: string) =>
  Number((screen.getByLabelText(label) as HTMLInputElement).value);

describe("selection, layers and properties", () => {
  it("selects from the layers list and deletes with the keyboard", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    await openStudio(await cupDraft(studio, [logo(), coffee()]));
    await showLayers(user);

    expect(screen.getByRole("region", { name: "Lớp" })).toBeInTheDocument();
    expect(layerNames()).toEqual(["Chữ: Cà phê", "Ảnh"]); // topmost first
    await user.click(option(/Chữ: Cà phê/));
    expect(option(/Chữ: Cà phê/)).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Delete}");

    expect(screen.queryByRole("option", { name: /Chữ: Cà phê/ })).not.toBeInTheDocument();
    expect(screen.getByText("Đã xóa phần tử")).toBeInTheDocument();
  });

  it("undoes a deletion with Ctrl+Z and redoes it with Ctrl+Shift+Z", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    await openStudio(await cupDraft(studio, [logo(), coffee()]));
    await showLayers(user);

    await user.click(option("Ảnh"));
    await user.keyboard("{Delete}");
    expect(screen.queryByRole("option", { name: "Ảnh" })).not.toBeInTheDocument();

    await user.keyboard("{Control>}z{/Control}");
    expect(layerNames()).toEqual(["Chữ: Cà phê", "Ảnh"]);
    await user.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(layerNames()).toEqual(["Chữ: Cà phê"]);
  });

  it("nudges with arrows but never past the surface edge", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo(at(8))]));
    await showLayers(user);
    await user.click(option("Ảnh"));
    act(() => stage().focus());

    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    // 5 mm along the cup at the logo's radius: a little less than 5 mm of `u` (arc at mid radius).
    const once = elementOf(services, "logo")!.placement.u;
    expect(once).toBeGreaterThan(2.9);
    expect(once).toBeLessThan(3.1);
    await user.keyboard("{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}");
    await user.keyboard("{ArrowDown}");

    await openPosition(user);
    expect(screen.getByLabelText("Vị trí ngang (mm)")).toHaveValue(0);
    expect(screen.getByLabelText("Vị trí dọc (mm)")).toHaveValue(55.5);
    await user.keyboard("{Escape}");
    // One history step per key press: the step down, then the press that reached the edge.
    await user.click(undoButton());
    await user.click(undoButton());
    await openPosition(user);
    expect(numberIn("Vị trí ngang (mm)")).toBeCloseTo(once, 1);
  });

  it("edits rotation and opacity from the context bar, one undo step per field", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo(), coffee()]));
    await showLayers(user);
    await user.click(option(/Chữ: Cà phê/));

    await openPosition(user);
    const rotation = screen.getByLabelText("Góc xoay (°)");
    await user.clear(rotation);
    await user.type(rotation, "15");
    await user.tab();
    expect(elementOf(services, "text")!.placement.rotationDeg).toBe(15);
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Độ mờ" }));
    const opacity = await screen.findByRole("slider", { name: "Độ mờ đục" });
    act(() => opacity.focus());
    await user.keyboard("{PageDown}"); // one key press is one scrub: one undo step
    expect(elementOf(services, "text")!.opacity).toBe(0.9);
    expect(opacity).toHaveAttribute("aria-valuetext", "90 %");
    await user.keyboard("{Escape}");

    await user.click(undoButton());
    expect(elementOf(services, "text")!.opacity).toBe(1);
    expect(elementOf(services, "text")!.placement.rotationDeg).toBe(15);
  });

  it("centres, duplicates and restacks the selection", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo(), coffee()]));
    const { surfaces } = services.current!;
    const [centreU, centreV] = surfaceSnapTargets(surfaces.byCode.BODY!, []);
    await showLayers(user);
    await user.click(option("Ảnh"));

    await layerAction(user, "Ảnh", "Đưa lên");
    expect(layerNames()).toEqual(["Ảnh", "Chữ: Cà phê"]);
    await user.click(option("Ảnh")); // back in the list: its keys include the shortcuts
    await user.keyboard("{Control>}[[{/Control}");
    expect(layerNames()).toEqual(["Chữ: Cà phê", "Ảnh"]);

    await openPosition(user);
    await user.click(screen.getByRole("button", { name: "Căn giữa ngang" }));
    await user.click(screen.getByRole("button", { name: "Căn giữa dọc" }));
    expect(elementOf(services, "logo")!.placement).toMatchObject({
      u: centreU!.u,
      v: centreV!.v,
    });
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Nhân bản" }));
    const { selectedId } = services.current!.editor.store.getState();
    expect(selectedId).not.toBe("logo");
    expect(elementOf(services, selectedId!)).toMatchObject({ type: "image" });
    expect(layerNames()).toEqual(["Chữ: Cà phê", "Ảnh", "Ảnh"]);
  });

  it("keeps a layer's four actions behind its ⋯, by keyboard too; Esc closes the menu, not the panel", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    await openStudio(await cupDraft(studio, [logo(), coffee()]));
    await showLayers(user);
    await user.click(option("Ảnh")); // the bottom layer: its ⋯ is the next tab stop
    await user.tab();
    expect(layerMenu("Ảnh")).toHaveFocus();
    expect(layerMenu("Chữ: Cà phê")).toHaveAttribute("tabindex", "-1");

    await user.keyboard("{Enter}");
    const items = within(await screen.findByRole("menu")).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Ẩn", "Khóa", "Đưa lên", "Đưa xuống"]);
    expect(items[2]).not.toHaveAttribute("aria-disabled");
    expect(items[3]).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Lớp" })).toBeInTheDocument();
    expect(option("Ảnh")).toHaveAttribute("aria-selected", "true");
    expect(layerMenu("Ảnh")).toHaveFocus();
  });

  it("hides and locks a layer; a locked element is neither nudged nor deleted", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo(), coffee()]));
    await showLayers(user);

    await layerAction(user, "Chữ: Cà phê", "Ẩn");
    expect(elementOf(services, "text")!.hidden).toBe(true);
    await layerAction(user, "Chữ: Cà phê", "Hiện");
    expect(elementOf(services, "text")!.hidden).toBe(false);

    await layerAction(user, "Chữ: Cà phê", "Khóa");
    expect(elementOf(services, "text")!.locked).toBe(true);
    await user.click(layerMenu("Chữ: Cà phê"));
    expect(await screen.findByRole("menuitem", { name: "Mở khóa" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(option(/Chữ: Cà phê/));
    await user.keyboard("{Delete}");
    act(() => stage().focus());
    await user.keyboard("{ArrowRight}");
    expect(elementOf(services, "text")!.placement.u).toBe(170);
    expect(option(/Chữ: Cà phê/)).toBeInTheDocument();
    await openPosition(user);
    expect(screen.getByLabelText("Vị trí ngang (mm)")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Xóa" })).toBeDisabled();
  });

  it("switches tools from the rail and with tool keys on the stage", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    await openStudio(await cupDraft(studio, []));

    expect(screen.getByRole("button", { name: "Chọn (V)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Vẽ (B)" }));
    expect(screen.getByRole("button", { name: "Vẽ (B)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Chọn (V)" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    act(() => stage().focus());
    await user.keyboard("t");
    expect(screen.getByRole("button", { name: "Chữ (T)" })).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("v");
    expect(screen.getByRole("button", { name: "Chọn (V)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("copies a bag face to another face, keeping each element's place across the width", async () => {
    const user = userEvent.setup();
    await designBackend();
    const services = await openStudio(MOCK_DESIGN_IDS.draft);
    // The seeded front holds "Tiệm Bánh Hoa" centred at u = 130; add a logo near its left edge.
    act(() =>
      services.current!.editor.apply((doc) =>
        addElement(
          doc,
          "FRONT",
          imageEl("front-logo", { placement: { ...at(20).placement, v: 140 } }),
        ),
      ),
    );

    await user.click(screen.getByRole("button", { name: "Sao chép sang mặt khác" }));
    await user.click(await screen.findByRole("button", { name: "Hông trái" }));

    const left = services.current!.editor.store.getState().document.surfaces.LEFT!;
    const [text, image] = left.elements;
    expect(text).toMatchObject({ type: "text", content: "Tiệm Bánh Hoa" });
    expect(image).toMatchObject({ type: "image" });
    expect(text!.id).not.toBe("el-bag-1");
    expect(image!.id).not.toBe("front-logo");
    // The front is 260 mm wide, the gusset 120 mm: `u` is scaled across, `v` is kept (R55).
    expect(text!.placement).toMatchObject({ u: 60, v: 140 });
    expect(image!.placement.u).toBeCloseTo((20 * 120) / 260, 6);
    expect(screen.getByText("Đã sao chép sang Hông trái")).toBeInTheDocument();
  });
});

describe("read-only designs", () => {
  it("has no editing tools, no panel and no bar, and the stage cannot change it", async () => {
    const user = userEvent.setup();
    await designBackend();
    const services = await openStudio(MOCK_DESIGN_IDS.approved);

    // Read-only: no tool items and no context bar; the rail keeps only its lists.
    expect(screen.queryByRole("button", { name: "Chữ (T)" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chọn (V)" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Thuộc tính phần tử" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo bản sửa" })).toBeInTheDocument();

    const text = () => elementOf(services, "el-cup-1");
    act(() => services.current!.editor.select("el-cup-1"));
    const placed = text()!.placement;
    act(() => stage().focus());
    await user.keyboard("{Delete}");
    await user.keyboard("{ArrowRight}");
    expect(text()).toBeDefined();
    expect(text()!.placement).toEqual(placed);

    await user.keyboard("t");
    expect(services.current!.editor.store.getState().tool).toBe("select");
  });

  it("opens its layers from the rail, and nothing there can change the design", async () => {
    const user = userEvent.setup();
    await designBackend();
    const services = await openStudio(MOCK_DESIGN_IDS.approved);

    await showLayers(user);
    await user.click(option("Chữ: Nhà Mình"));
    expect(services.current!.editor.store.getState().selectedId).toBe("el-cup-1");
    await user.keyboard("{Delete}");
    expect(option("Chữ: Nhà Mình")).toBeInTheDocument();
    expect(layerMenu("Chữ: Nhà Mình")).toBeDisabled();
  });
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

describe("on the stage", () => {
  beforeEach(() => sizeTheStage());

  it("drags an element, snapping to the surface centre, as one undo step", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo(at(100, 30))]));
    const { surface, toScreen, targetAt } = overlayOf(services);
    const centreU = surfaceSnapTargets(surface, [])[0]!.u!;

    await user.pointer({
      keys: "[MouseLeft>]",
      target: targetAt(toScreen(100, 30)),
      coords: toScreen(100, 30),
    });
    expect(services.current!.editor.store.getState().selectedId).toBe("logo");
    await user.pointer({ coords: toScreen(150, 30) });
    await nextFrame(); // a move is applied on the next animation frame
    expect(elementOf(services, "logo")!.placement.u).toBeCloseTo(150, 6);
    await user.pointer({ coords: toScreen(centreU + 1.2, 30) });
    await nextFrame();
    await user.pointer({ keys: "[/MouseLeft]" });

    expect(elementOf(services, "logo")!.placement.u).toBeCloseTo(centreU, 6);
    expect(elementOf(services, "logo")!.placement.v).toBeCloseTo(30, 6);
    await user.click(undoButton());
    expect(elementOf(services, "logo")!.placement.u).toBe(100);
  });

  it("rotates with the rotate handle, snapping to 15° with Shift", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo()]));
    act(() => services.current!.editor.select("logo"));
    const { toScreen, handleAt, targetAt } = overlayOf(services);
    const pivot = toScreen(100, 55);
    const grab = handleAt("rotate");
    // The handle swept 20° clockwise about the logo's centre.
    const turn = (20 * Math.PI) / 180;
    const [dx, dy] = [grab.clientX - pivot.clientX, grab.clientY - pivot.clientY];
    const swept = {
      clientX: pivot.clientX + dx * Math.cos(turn) - dy * Math.sin(turn),
      clientY: pivot.clientY + dx * Math.sin(turn) + dy * Math.cos(turn),
    };

    await user.keyboard("{Shift>}");
    await user.pointer([
      { keys: "[MouseLeft>]", target: targetAt(grab), coords: grab },
      { coords: swept },
      { keys: "[/MouseLeft]" },
    ]);
    await user.keyboard("{/Shift}");

    expect(elementOf(services, "logo")!.placement.rotationDeg).toBe(15);
  });

  it("scales from a corner keeping the ratio", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo()]));
    act(() => services.current!.editor.select("logo"));
    const { toScreen, handleAt, targetAt } = overlayOf(services);
    const pivot = toScreen(100, 55);
    const corner = handleAt("scale", 2);
    // Twice as far from the centre as the bottom-right corner.
    const twice = {
      clientX: 2 * corner.clientX - pivot.clientX,
      clientY: 2 * corner.clientY - pivot.clientY,
    };

    await user.pointer([
      { keys: "[MouseLeft>]", target: targetAt(corner), coords: corner },
      { coords: twice },
      { keys: "[/MouseLeft]" },
    ]);

    expect(elementOf(services, "logo")).toMatchObject({
      widthMm: 30,
      heightMm: 30,
      placement: { scale: expect.closeTo(2, 6) },
    });
  });

  it("offers no rotation for an element wrapped around the cup", async () => {
    const user = userEvent.setup();
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [coffee({ wrap: true })]));
    act(() => services.current!.editor.select("text"));
    const { handles } = overlayOf(services);

    expect(handles("scale")).toHaveLength(4);
    expect(handles("rotate")).toHaveLength(0);
    await openPosition(user);
    expect(screen.getByLabelText("Góc xoay (°)")).toBeDisabled();
    expect(
      screen.getByText("Phần tử uốn theo thân ly luôn nằm ngang nên không xoay được."),
    ).toBeInTheDocument();
  });

  it("outlines a locked element without handles", async () => {
    const { store: studio } = await designBackend();
    const services = await openStudio(await cupDraft(studio, [logo({ locked: true })]));
    act(() => services.current!.editor.select("logo"));
    const { svg, handles } = overlayOf(services);

    expect(svg.querySelector("polygon")).not.toBeNull();
    expect(handles("scale")).toHaveLength(0);
    expect(handles("rotate")).toHaveLength(0);
  });
});

describe("on a small touch stage", () => {
  beforeEach(() => {
    // A 375 px wide touch stage at "Vừa khung": about 1.1 px per mm on the cup, handles for touch.
    sizeTheStage(375, 480);
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(pointer: coarse)",
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });

  /** A small 20 × 8 mm image on the cup body, selected. */
  async function smallSelected() {
    const { store: studio } = await designBackend();
    const small = logo({ widthMm: 20, heightMm: 8 });
    const services = await openStudio(await cupDraft(studio, [small]));
    act(() => services.current!.editor.select("logo"));
    return { services, ...overlayOf(services) };
  }

  it("moves a small selected element pressed inside it, though its handles reach over it", async () => {
    const user = userEvent.setup();
    const { services, k, toScreen, handles, targetAt } = await smallSelected();
    expect(k).toBeLessThan(1.5);
    expect(handles("scale")).toHaveLength(4);
    const centre = toScreen(100, 55);

    await user.pointer([
      { keys: "[MouseLeft>]", target: targetAt(centre), coords: centre },
      { coords: { clientX: centre.clientX + 30, clientY: centre.clientY } },
      { keys: "[/MouseLeft]" },
    ]);

    const { placement } = elementOf(services, "logo")!;
    expect(placement.scale).toBe(1);
    expect(placement.u).toBeGreaterThan(100 + 20);
  });

  it("scales smoothly from a press just outside a corner", async () => {
    const user = userEvent.setup();
    const { services, toScreen, handleAt, targetAt } = await smallSelected();
    const pivot = toScreen(100, 55);
    const corner = handleAt("scale", 2);
    // Outwards along the centre → corner diagonal, in screen px.
    const [dx, dy] = [corner.clientX - pivot.clientX, corner.clientY - pivot.clientY];
    const reach = Math.hypot(dx, dy);
    const out = (px: number) => ({
      clientX: corner.clientX + (dx / reach) * px,
      clientY: corner.clientY + (dy / reach) * px,
    });

    await user.pointer({ keys: "[MouseLeft>]", target: targetAt(out(4)), coords: out(4) });
    await user.pointer({ coords: out(6) });
    await nextFrame();
    // The corner followed the pointer 2 px outwards: the reference is the corner, not the press.
    const first = elementOf(services, "logo")!.placement.scale;
    expect(first).toBeCloseTo((reach + 2) / reach, 6);
    expect(first).toBeLessThan(1.25);
    await user.pointer({ coords: out(4 + reach) });
    await user.pointer({ keys: "[/MouseLeft]" });

    expect(elementOf(services, "logo")!.placement.scale).toBeCloseTo(2, 6);
  });
});
