import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { fitScale, roomAround } from "../components/studio/stage-fit";
import type { StudioServices } from "../components/studio/studio-context";
import { emptyDocument, MAX_ZOOM, MIN_ZOOM, type DesignElement, type ToolId } from "../engine";
import { cup12oz, imageEl, textEl } from "../engine/__tests__/fixtures";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

// Each test renders the whole studio: well over 5 s in a loaded full run.
vi.setConfig({ testTimeout: 15_000 });

const VIEW = { width: 375, height: 480 };

beforeEach(() => {
  signIn();
  // jsdom has no canvas: `getContext` logs "not implemented" before answering null.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
  // jsdom lays nothing out: the stage gets a size, so that the drawing has a scale.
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
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(VIEW.width);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(VIEW.height);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

const at = (u: number, v = 55) => ({ placement: { u, v, rotationDeg: 0, scale: 1 } });
const logo = (more: { locked?: boolean } = {}) =>
  imageEl("logo", { ...at(100), widthMm: 30, heightMm: 30, ...more });
/** Two places on the cup's body: on the logo, and where there is nothing. */
const ON_LOGO = [100, 55] as const;
const ON_NOTHING = [200, 90] as const;

const view = () => screen.getByRole("group", { name: /^Khung vẽ/ });
/** The ground around the sheet: in the view, beside the drawing. */
const beside = () => view().firstElementChild as HTMLElement;
const nextFrame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

/**
 * A minimal layout for the stage: the view's corner is the page's, the drawing lies at (20, 10) in it with the size the
 * stage gave it, and goes with the view's scroll, which lands on whole px as a browser's does.
 */
function layOut(frame: HTMLElement, drawing: HTMLElement, sheet: Element) {
  for (const side of ["scrollLeft", "scrollTop"] as const) {
    let scrolled = 0;
    Object.defineProperty(frame, side, {
      get: () => scrolled,
      set: (next: number) => {
        scrolled = Math.floor(next);
      },
    });
  }
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this === frame) return new DOMRect(0, 0, VIEW.width, VIEW.height);
    if (this !== drawing && this !== sheet) return new DOMRect();
    const { width, height } = drawing.style;
    return new DOMRect(
      20 - frame.scrollLeft,
      10 - frame.scrollTop,
      parseFloat(width),
      parseFloat(height),
    );
  });
}

/** The studio of a new 12oz cup with `elements` on its body (bottom first), laid out, zoomed so far, `tool` in hand. */
async function openCup(
  elements: DesignElement[] = [],
  { zoom = 1, tool = "select" }: { zoom?: number; tool?: ToolId } = {},
) {
  const { store } = await designBackend();
  const document = {
    ...emptyDocument(cup12oz),
    surfaces: { BODY: { background: { kind: "none" as const }, elements } },
  };
  const seen: { current?: StudioServices } = {};
  renderWithProviders(
    <DesignStudio
      designId={await draftIn(store, STUDIO_PRODUCTS.cup, document, "Ly thử")}
      fonts={TEST_FONTS}
      onServices={(services) => {
        seen.current = services;
      }}
    />,
  );
  await screen.findByRole("group", { name: "Công cụ" }, { timeout: 4000 });
  const { editor, surfaces } = seen.current!;
  const drawing = screen.getByRole("img", { name: /^Bản thiết kế/ });
  const sheet = window.document.querySelector("svg[data-stage-overlay]")!;
  layOut(view(), drawing, sheet);
  act(() => {
    editor.setZoom(zoom);
    editor.setTool(tool);
  });

  const state = () => editor.store.getState();
  const onCup = () => state().document.surfaces.BODY?.elements ?? [];
  const box = () => drawing.getBoundingClientRect();
  return {
    editor,
    drawing,
    sheet,
    state,
    onCup,
    zoom: () => state().zoom,
    placeOf: (id: string) => onCup().find((element) => element.id === id)?.placement,
    /** Where a place (u, v) mm on the cup is on the page. */
    pageOf: ([u, v]: readonly [number, number]) => {
      const { flatBounds: bounds, toFlat } = surfaces.byCode.BODY!;
      const { x, y } = toFlat(u, v);
      const k = box().width / bounds.width;
      return {
        clientX: box().left + (x - bounds.x) * k,
        clientY: box().top + (y - bounds.y) * k,
      };
    },
    /** The point of the drawing that is at (x, y) on the page now, and how far it is from there later, in px. */
    pointUnder: (x: number, y: number) => {
      const [fx, fy] = [(x - box().left) / box().width, (y - box().top) / box().height];
      return () => Math.hypot(box().left + fx * box().width - x, box().top + fy * box().height - y);
    },
  };
}

const scrollOf = (element: HTMLElement) => [element.scrollLeft, element.scrollTop];

describe("the mouse wheel over the stage", () => {
  const POINTER = { clientX: 150, clientY: 80 };
  /** Turns the wheel over the drawing; answers whether the browser still does with it what it does by itself. */
  const turn = (init: WheelEventInit) =>
    fireEvent.wheel(screen.getByRole("img", { name: /^Bản thiết kế/ }), { ...POINTER, ...init });

  it("zooms about the point under the pointer, and the page stays where it is", async () => {
    const cup = await openCup();
    const offset = cup.pointUnder(150, 80);

    expect(turn({ deltaY: -100 })).toBe(false);
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.2, 6);
    expect(screen.getByLabelText("Mức phóng")).toHaveTextContent("115%");
    expect(scrollOf(view())).not.toEqual([0, 0]);
    expect(offset()).toBeLessThan(2);

    expect(turn({ deltaY: 100 })).toBe(false);
    await nextFrame();
    expect(cup.zoom()).toBe(1);
    expect(screen.getByRole("button", { name: "Vừa khung" })).toBeDisabled();
  });

  it("adds up what it is turned in a frame, and draws it once", async () => {
    const cup = await openCup();
    const drawn = vi.fn();
    cup.editor.store.subscribe((state, before) => {
      if (state.zoom !== before.zoom) drawn(state.zoom);
    });

    turn({ deltaY: -100 });
    turn({ deltaY: -150 });
    expect(drawn).not.toHaveBeenCalled();
    await nextFrame();

    expect(drawn).toHaveBeenCalledOnce();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.5, 6);
  });

  it("goes as far as the buttons do, either way", async () => {
    const cup = await openCup();

    turn({ deltaY: -5000 });
    await nextFrame();
    expect(cup.zoom()).toBe(MAX_ZOOM);
    expect(screen.getByRole("button", { name: "Phóng to" })).toBeDisabled();

    turn({ deltaY: 5000 }); // stops where all of the drawing is in view
    await nextFrame();
    turn({ deltaY: 5000 });
    await nextFrame();
    expect(cup.zoom()).toBe(MIN_ZOOM);
    expect(screen.getByRole("button", { name: "Thu nhỏ" })).toBeDisabled();
  });

  it("stops where all of the drawing is in view, from either side", async () => {
    const cup = await openCup([], { zoom: 1.25 });

    turn({ deltaY: 300 });
    await nextFrame();
    expect(cup.zoom()).toBe(1);

    turn({ deltaY: 100 });
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** -0.2, 6);
    turn({ deltaY: -200 });
    await nextFrame();
    expect(cup.zoom()).toBe(1);
  });

  it("reads a wheel that counts in lines or in pages", async () => {
    const cup = await openCup();

    turn({ deltaY: -3, deltaMode: WheelEvent.DOM_DELTA_LINE });
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.15, 6);

    turn({ deltaY: -1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 1.15, 6);
  });

  it("follows a pinch on a touchpad, and a wheel with Ctrl held no faster than without", async () => {
    const cup = await openCup();

    expect(turn({ deltaY: -5, ctrlKey: true })).toBe(false);
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.1, 6);

    expect(turn({ deltaY: -100, ctrlKey: true })).toBe(false);
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.3, 6);
  });

  it("moves the view when it is turned sideways", async () => {
    const cup = await openCup([], { zoom: 2 });

    expect(turn({ deltaX: 60, deltaY: 4 })).toBe(false);
    await nextFrame();

    expect(scrollOf(view())).toEqual([60, 0]);
    expect(cup.zoom()).toBe(2);
  });

  it("holds on to the point under a pointer that stays, however many turns it takes", async () => {
    const cup = await openCup();
    const offset = cup.pointUnder(150, 80);

    for (let turns = 0; turns < 60; turns += 1) {
      turn({ deltaY: -10 });
      await nextFrame();
    }

    expect(cup.zoom()).toBeCloseTo(2 ** 1.2, 6);
    expect(offset()).toBeLessThan(2);
  });

  it("takes another point once the pointer or the view has moved", async () => {
    const cup = await openCup();
    turn({ deltaY: -100 });
    await nextFrame();

    view().scrollLeft += 40;
    const offset = cup.pointUnder(150, 80);
    turn({ deltaY: -100 });
    await nextFrame();
    expect(offset()).toBeLessThan(2);

    const other = cup.pointUnder(60, 30);
    turn({ deltaY: -100, clientX: 60, clientY: 30 });
    await nextFrame();
    expect(other()).toBeLessThan(2);
  });

  it("zooms with a tool in hand, and on a design there to be looked at", async () => {
    const cup = await openCup([logo()], { tool: "brush" });

    turn({ deltaY: -100 });
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.2, 6);
    expect(cup.onCup()).toHaveLength(1);

    act(() => cup.editor.setReadOnly(true));
    turn({ deltaY: -100 });
    await nextFrame();
    expect(cup.zoom()).toBeCloseTo(2 ** 0.4, 6);
  });

  it("leaves what is being dragged under the pointer", async () => {
    const cup = await openCup([logo()]);
    const press = { pointerId: 1, pointerType: "mouse", button: 0, buttons: 1 };
    const from = cup.pageOf(ON_LOGO);

    fireEvent.pointerDown(cup.sheet, { ...press, ...from });
    turn({ deltaY: -100, ...from });
    await nextFrame();
    fireEvent.pointerMove(cup.sheet, { ...press, ...from });
    fireEvent.pointerUp(cup.sheet, { ...press, buttons: 0, ...from });

    expect(cup.zoom()).toBeCloseTo(2 ** 0.2, 6);
    // Within the px the scroll falls short of, and the snapping of a dragged element.
    expect(cup.placeOf("logo")!.u).toBeCloseTo(ON_LOGO[0], -1);
    expect(cup.placeOf("logo")!.v).toBeCloseTo(ON_LOGO[1], -1);
  });
});

describe("the zoom buttons", () => {
  it("keep what is in the middle of the view there", async () => {
    const user = userEvent.setup();
    const cup = await openCup([], { zoom: 2 });
    view().scrollLeft = 90;
    const offset = cup.pointUnder(VIEW.width / 2, VIEW.height / 2);

    await user.click(screen.getByRole("button", { name: "Phóng to" }));
    expect(cup.zoom()).toBe(2.5);
    expect(offset()).toBeLessThan(2);
  });
});

describe("moving the stage's view with the mouse", () => {
  const LEFT = { pointerId: 1, pointerType: "mouse", button: 0, buttons: 1 };
  const MIDDLE = { ...LEFT, button: 1, buttons: 4 };
  type Mouse = typeof LEFT;
  type Place = { clientX: number; clientY: number };

  /** Presses `button` at `from` on `target`, goes by (dx, dy) px in two steps and lets go, as a browser reports it. */
  function drag(target: Element, button: Mouse, { clientX, clientY }: Place, dx = -40, dy = -30) {
    const to = (part: number) => ({ clientX: clientX + part * dx, clientY: clientY + part * dy });
    fireEvent.pointerDown(target, { ...button, ...to(0) });
    fireEvent.pointerMove(target, { ...button, ...to(0.5) });
    fireEvent.pointerMove(target, { ...button, ...to(1) });
    fireEvent.pointerUp(target, { ...button, buttons: 0, ...to(1) });
    if (button.button === 0) fireEvent.click(target, to(1));
  }
  const click = (target: Element, place: Place) => drag(target, LEFT, place, 1, 1);
  const holdSpace = (on: Element = view()) => fireEvent.keyDown(on, { key: " " });
  const releaseSpace = () => fireEvent.keyUp(view(), { key: " " });

  it("goes by the ground of a zoomed drawing, and keeps what is selected", async () => {
    const cup = await openCup([logo()], { zoom: 2 });
    act(() => cup.editor.select("logo"));

    drag(cup.sheet, LEFT, cup.pageOf(ON_NOTHING));
    expect(scrollOf(view())).toEqual([40, 30]);

    drag(beside(), LEFT, { clientX: 5, clientY: 300 }, 10, 20);
    expect(scrollOf(view())).toEqual([30, 10]);
    expect(cup.state().selectedId).toBe("logo");
    expect(cup.placeOf("logo")).toMatchObject({ u: 100, v: 55 });
    expect(cup.state().canUndo).toBe(false);
  });

  it("lets go of what is selected at a mere click, on the sheet or beside it", async () => {
    const cup = await openCup([logo()], { zoom: 2 });

    for (const zoom of [2, 1]) {
      act(() => cup.editor.setZoom(zoom));
      for (const [target, place] of [
        [cup.sheet, cup.pageOf(ON_NOTHING)],
        [beside(), { clientX: 5, clientY: 300 }],
      ] as const) {
        act(() => cup.editor.select("logo"));
        click(target, place);
        expect(cup.state().selectedId).toBeNull();
      }
    }
    expect(scrollOf(view())).toEqual([0, 0]);
  });

  it("leaves the drag of what is on the sheet to that", async () => {
    const cup = await openCup([logo()], { zoom: 2 });

    drag(cup.sheet, LEFT, cup.pageOf(ON_LOGO), 80, 0);

    expect(cup.placeOf("logo")!.u).toBeGreaterThan(ON_LOGO[0] + 20);
    expect(scrollOf(view())).toEqual([0, 0]);
  });

  it("goes by what cannot be moved: a locked picture, a design there to be looked at", async () => {
    const cup = await openCup([logo({ locked: true })], { zoom: 2 });

    drag(cup.sheet, LEFT, cup.pageOf(ON_LOGO));
    expect(scrollOf(view())).toEqual([40, 30]);
    expect(cup.state().selectedId).toBe("logo");

    act(() => cup.editor.setReadOnly(true));
    drag(cup.sheet, LEFT, cup.pageOf(ON_NOTHING));
    expect(scrollOf(view())).toEqual([80, 60]);
    expect(cup.placeOf("logo")).toMatchObject({ u: 100, v: 55 });
  });

  it("goes by the middle button with any tool in hand, and the browser does not scroll by it", async () => {
    const cup = await openCup([logo()], { zoom: 2, tool: "brush" });
    const from = cup.pageOf(ON_LOGO);

    fireEvent.pointerDown(cup.sheet, { ...MIDDLE, ...from });
    expect(fireEvent.mouseDown(cup.sheet, { button: 1, ...from })).toBe(false);
    fireEvent.pointerMove(cup.sheet, { ...MIDDLE, clientX: from.clientX - 25, clientY: 0 });
    fireEvent.pointerUp(cup.sheet, { ...MIDDLE, buttons: 0 });

    expect(view().scrollLeft).toBe(25);
    expect(cup.onCup()).toEqual([expect.objectContaining({ id: "logo", ...at(100) })]);
  });

  it("goes by a drag with Space held, which neither draws nor adds", async () => {
    const cup = await openCup([], { zoom: 2, tool: "brush" });

    expect(holdSpace()).toBe(false); // the view would scroll by a page
    drag(cup.sheet, LEFT, cup.pageOf(ON_NOTHING));
    expect(scrollOf(view())).toEqual([40, 30]);
    act(() => cup.editor.setTool("text"));
    click(cup.drawing, cup.pageOf(ON_NOTHING));
    expect(cup.onCup()).toEqual([]);

    releaseSpace();
    act(() => cup.editor.setTool("brush"));
    drag(cup.sheet, LEFT, cup.pageOf(ON_NOTHING));
    expect(cup.onCup()).toEqual([expect.objectContaining({ type: "drawing" })]);
    act(() => cup.editor.setTool("text"));
    click(cup.drawing, cup.pageOf([60, 40]));
    expect(cup.onCup()).toHaveLength(2);
  });

  it("leaves a finger to the tool, and one beside the sheet to a pinch", async () => {
    const finger = { ...LEFT, pointerType: "touch" };
    const cup = await openCup([logo()], { zoom: 2 });
    act(() => cup.editor.select("logo"));

    drag(beside(), finger, { clientX: 5, clientY: 300 });
    expect(cup.state().selectedId).toBe("logo");
    drag(cup.sheet, finger, cup.pageOf(ON_NOTHING));
    expect(cup.state().selectedId).toBeNull();
    expect(scrollOf(view())).toEqual([0, 0]);
  });

  it("has Space with the tool just picked still in focus, once the pointer is on the drawing", async () => {
    const user = userEvent.setup();
    const cup = await openCup([], { zoom: 2 });
    const brush = screen.getByRole("button", { name: "Vẽ (B)" });
    await user.click(brush);
    expect(brush).toHaveFocus();

    fireEvent.pointerMove(cup.sheet, { ...LEFT, buttons: 0, ...cup.pageOf(ON_NOTHING) });
    expect(holdSpace(brush)).toBe(false);
    drag(cup.sheet, LEFT, cup.pageOf(ON_NOTHING));
    expect(fireEvent.keyUp(brush, { key: " " })).toBe(false);
    expect(scrollOf(view())).toEqual([40, 30]);
    expect(cup.onCup()).toEqual([]);

    // Come to with the keyboard, wherever the pointer lies, the tool is what Space presses.
    fireEvent.keyDown(brush, { key: "Tab" });
    expect(holdSpace(brush)).toBe(true);
    expect(view()).not.toHaveClass("**:cursor-grab");
  });

  it("leaves Space to a field and to a button in focus", async () => {
    const user = userEvent.setup();
    const cup = await openCup([textEl("text", { content: "Cà", ...at(170) })], { zoom: 2 });
    act(() => {
      cup.editor.select("text");
      view().focus();
    });

    await user.keyboard("{Enter}");
    fireEvent.pointerMove(cup.sheet, { ...LEFT, buttons: 0, ...cup.pageOf(ON_NOTHING) });
    await user.keyboard(" phê");
    expect(cup.onCup()[0]).toMatchObject({ content: "Cà phê" });

    act(() => screen.getByRole("button", { name: "Phóng to" }).focus());
    await user.keyboard(" ");
    expect(cup.zoom()).toBe(2.5);
    expect(view()).not.toHaveClass("**:cursor-grab");
  });

  it("lets go when the end of the drag, or of Space, was out of sight", async () => {
    const cup = await openCup([logo()], { zoom: 2 });
    const from = cup.pageOf(ON_NOTHING);
    const move = (buttons: number, clientX: number) =>
      fireEvent.pointerMove(cup.sheet, { ...LEFT, buttons, clientX, clientY: from.clientY });

    // Let go of outside the window: the next move is with no button down.
    fireEvent.pointerDown(cup.sheet, { ...LEFT, ...from });
    move(1, from.clientX - 40);
    move(0, from.clientX - 90);
    move(0, from.clientX - 140);
    expect(view().scrollLeft).toBe(40);

    fireEvent.pointerDown(cup.sheet, { ...LEFT, ...from });
    move(1, from.clientX - 10);
    fireEvent.lostPointerCapture(view(), LEFT);
    move(1, from.clientX - 60);
    expect(view().scrollLeft).toBe(50);

    holdSpace();
    fireEvent.blur(window);
    drag(cup.sheet, LEFT, cup.pageOf(ON_LOGO), 80, 0);
    expect(cup.placeOf("logo")!.u).toBeGreaterThan(ON_LOGO[0] + 20);
    expect(view().scrollLeft).toBe(50);
  });

  it("shows a hand where a drag moves the view, and nowhere else", async () => {
    const cup = await openCup([logo()]);
    const look = (place: Place, target = cup.sheet) =>
      fireEvent.pointerMove(target, { ...LEFT, button: -1, buttons: 0, ...place });

    look(cup.pageOf(ON_NOTHING));
    expect(view()).not.toHaveClass("cursor-grab");
    act(() => cup.editor.setZoom(2));
    expect(view()).toHaveClass("cursor-grab");
    look(cup.pageOf(ON_LOGO));
    expect(view()).not.toHaveClass("cursor-grab");

    act(() => cup.editor.select("logo"));
    look(cup.pageOf(ON_NOTHING));
    expect(view()).toHaveClass("cursor-grab");
    const handle = cup.sheet.querySelector("[data-handle='rotate'] circle")!;
    look(cup.pageOf(ON_NOTHING), handle);
    expect(view()).not.toHaveClass("cursor-grab");

    act(() => cup.editor.setTool("brush"));
    look(cup.pageOf(ON_NOTHING));
    expect(view()).not.toHaveClass("cursor-grab");
    holdSpace();
    expect(view()).toHaveClass("cursor-grab", "**:cursor-grab");
    fireEvent.pointerDown(cup.sheet, { ...LEFT, ...cup.pageOf(ON_NOTHING) });
    expect(view()).toHaveClass("cursor-grabbing");
    fireEvent.pointerUp(cup.sheet, { ...LEFT, buttons: 0 });
    releaseSpace();
    expect(view()).not.toHaveClass("cursor-grab", "cursor-grabbing");
  });
});

describe("what the stage says the mouse does", () => {
  it("goes with the tool in hand", async () => {
    const { editor } = await openCup();
    expect(
      screen.getByText("Lăn chuột để phóng to, kéo chỗ trống để di chuyển"),
    ).toBeInTheDocument();

    act(() => editor.setTool("brush"));
    expect(
      screen.getByText("Lăn chuột để phóng to, giữ phím cách rồi kéo để di chuyển"),
    ).toBeInTheDocument();

    act(() => {
      editor.setTool("select");
      editor.setReadOnly(true);
    });
    expect(screen.getByText("Lăn chuột để phóng to, kéo để di chuyển")).toBeInTheDocument();
  });

  it("is in the keys the view is described by", async () => {
    await openCup();
    expect(view()).toHaveAccessibleDescription(/Lăn chuột: phóng to, thu nhỏ\. Giữ phím cách/);
  });
});

describe("the room around the drawing", () => {
  it("fills the view with the drawing at its fit, by no more than there is", () => {
    const bounds = { width: 100, height: 300 };
    for (const box of [
      { width: 641, height: 480 },
      { width: 200, height: 903 },
    ]) {
      const scale = fitScale(box, bounds);
      const { paddingInline, paddingBlock } = roomAround(box, bounds, scale);
      const [width, height] = [100 * scale + 2 * paddingInline, 300 * scale + 2 * paddingBlock];

      expect(Math.min(paddingInline, paddingBlock)).toBe(24);
      expect(width).toBeLessThanOrEqual(box.width);
      expect(width).toBeGreaterThan(box.width - 2);
      expect(height).toBeLessThanOrEqual(box.height);
      expect(height).toBeGreaterThan(box.height - 2);
    }
  });

  it("is none before the stage has a size", () => {
    const none = { width: 0, height: 0 };
    const bounds = { width: 100, height: 300 };
    expect(roomAround(none, bounds, fitScale(none, bounds))).toEqual({
      paddingInline: 0,
      paddingBlock: 0,
    });
  });
});
