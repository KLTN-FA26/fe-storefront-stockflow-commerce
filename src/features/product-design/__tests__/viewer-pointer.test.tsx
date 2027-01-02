import { act, createEvent, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_CONFIGS } from "@/lib/api/mock-fixtures/design-print-configs";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import { PANEL_BODY } from "../components/studio/studio-panel-context";
import {
  addElement,
  emptyDocument,
  normalizeInks,
  type DesignDocument,
  type PrintAreaCode,
  type SurfacePoint,
} from "../engine";
import { bagM, imageEl, pngBytes, textEl } from "../engine/__tests__/fixtures";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

/** The viewers the studio built: jsdom has no WebGL, so a fake stands in and says what is under the pointer. */
const built = vi.hoisted(() => [] as { hold: ReturnType<typeof vi.fn>; turnedTo: string[] }[]);
/** The face the pointer is over: a px of the page is a millimetre of it; `null` beside the product. */
const under = vi.hoisted(() => ({ face: "FRONT" as string | null }));

vi.mock("../engine", async (importOriginal) => {
  const engine = await importOriginal<typeof import("../engine")>();
  class FakeViewer {
    /** The faces it turned to: as the real one, it does not turn while it is held. */
    readonly turnedTo: string[] = [];
    private held = false;
    readonly hold = vi.fn((on: boolean) => {
      this.held = on;
    });
    focusSurface(code: string) {
      if (!this.held) this.turnedTo.push(code);
    }
    readonly setHomeAround = vi.fn();
    private side = 0.5;
    setSideAround(around: number) {
      if (!this.held && around !== this.side) this.turnedTo.push(`BODY ${around}`);
      this.side = around;
    }
    readonly dispose = vi.fn();
    readonly setModel = vi.fn();
    readonly setSurfaceTexture = vi.fn();
    readonly setAutoRotate = vi.fn();
    readonly resetView = vi.fn();
    readonly zoomBy = vi.fn();
    readonly setMarks = vi.fn();
    readonly scale = 1;
    pick(u: number, v: number) {
      return under.face ? { surfaceCode: under.face, u, v } : null;
    }
    constructor() {
      built.push(this);
    }
    on() {
      return () => undefined;
    }
  }
  return { ...engine, isWebGLAvailable: () => true, ProductViewer: FakeViewer };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

// Each test renders the whole studio over the design mock (~0.2 s a request).
vi.setConfig({ testTimeout: 20_000 });

beforeEach(() => {
  built.length = 0;
  under.face = "FRONT";
  signIn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
  // The pointer is read once a frame: here at once.
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 0;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

const LOGO = { ...imageEl("logo"), widthMm: 40, heightMm: 20 };
const FRONT_MIDDLE: SurfacePoint = { u: 160, v: 150 };
/** The bag with a name in the middle of its front. */
const withText = () =>
  addElement(
    emptyDocument(bagM),
    "FRONT",
    textEl("name", {
      content: "Mộc Trà",
      placement: { ...FRONT_MIDDLE, rotationDeg: 0, scale: 1 },
    }),
  );

/** A draft printed on its front only, as the bag starts, or on both sides. */
async function openBag(
  document: DesignDocument = emptyDocument(bagM),
  layout: "ONE_SIDE" | "TWO_SIDES" = "ONE_SIDE",
) {
  const { store } = await designBackend();
  const id = await draftIn(
    store,
    STUDIO_PRODUCTS.bag,
    normalizeInks({
      ...document,
      schemaVersion: 2,
      print: { methodCode: "SCREEN", layout, underbase: false, inks: [] },
    }),
  );
  return openStudio(id);
}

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
  await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, { timeout: 4000 });
  const services = () => seen.current!;
  return {
    services,
    state: () => services().editor.store.getState(),
    on: (code: PrintAreaCode) =>
      services().editor.store.getState().document.surfaces[code]?.elements ?? [],
  };
}

const product = () => screen.getByRole("img", { name: /Mô hình 3D của sản phẩm/ });
const stage = () => screen.getByRole("group", { name: /^Khung vẽ/ });
const textField = () => screen.queryByRole("textbox", { name: "Nội dung chữ" });
const at = ({ u, v }: SurfacePoint) => ({ clientX: u, clientY: v });

/** jsdom's pointer events carry no coordinates of their own. */
function pointer(type: "pointerDown" | "pointerMove" | "pointerUp", point: SurfacePoint, held = 1) {
  const event = createEvent[type](product());
  Object.defineProperties(event, {
    clientX: { value: point.u },
    clientY: { value: point.v },
    button: { value: 0 },
    buttons: { value: type === "pointerUp" ? 0 : held },
    pointerId: { value: 1 },
    pointerType: { value: "mouse" },
  });
  fireEvent(product(), event);
  return event;
}
function press(point: SurfacePoint) {
  pointer("pointerDown", point);
  pointer("pointerUp", point);
  fireEvent.click(product(), at(point));
}

describe("adding on the 3D product", () => {
  it("offers what to put on the empty place that was pressed, and puts a text there, open for typing", async () => {
    const studio = await openBag(undefined, "TWO_SIDES");
    const user = userEvent.setup();
    under.face = "BACK";

    press({ u: 120, v: 140 });

    expect(studio.state().activeSurface).toBe("BACK");
    expect(studio.state().target).toEqual({ u: 120, v: 140 });
    expect(await screen.findByRole("dialog", { name: "Thêm vào Mặt sau" })).toBeInTheDocument();
    // The face is in sight, under the pointer and beside the menu: the product does not turn away with it.
    expect(built[0]!.turnedTo).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Chữ" }));

    const [text] = studio.on("BACK");
    expect(text).toMatchObject({ type: "text", placement: { u: 120, v: 140 } });
    expect(studio.state().target).toBeNull();
    expect(screen.queryByText("Thêm vào Mặt sau")).toBeNull();
    expect(await screen.findByRole("textbox", { name: /chữ/i })).toBeInTheDocument();
  });

  it("stays still when the back of a cup printed on two sides is pressed, the drawing going there", async () => {
    const config = MOCK_PRINT_CONFIGS[STUDIO_PRODUCTS.cup.sku];
    const [option] = MOCK_PRINT_OPTIONS;
    if (!config || !option) throw new Error("the cup has a print configuration");
    config.printOptions = [{ ...option, printLayout: "TWO_SIDES", frameWidthMm: 60 }];
    try {
      const { store } = await designBackend();
      const studio = await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup));
      const [u0, u1] = studio.services().surfaces.byCode.BODY!.uRange;
      under.face = "BODY";
      expect(studio.state().frameSide).toBe(0);
      const before = [...built[0]!.turnedTo];

      press({ u: u0 + (u1 - u0) * 0.75, v: 50 });

      expect(studio.state().frameSide).toBe(1);
      expect(built[0]!.turnedTo).toEqual(before);

      // A text lying there is picked the same way, from the front.
      const back = { u: u0 + (u1 - u0) * 0.75, v: 50 };
      const placement = { ...back, rotationDeg: 0, scale: 1 };
      act(() => {
        const { editor } = studio.services();
        const text = textEl("name", { content: "Mộc Trà", placement });
        editor.apply((doc) => addElement(doc, "BODY", text));
        editor.select(null);
        editor.setFrameSide(0);
      });
      const turned = [...built[0]!.turnedTo];
      press(back);
      expect(studio.state()).toMatchObject({ selectedId: "name", frameSide: 1 });
      expect(built[0]!.turnedTo).toEqual(turned);
    } finally {
      delete config.printOptions;
    }
  });

  it("keeps the place for the image or the shape picked next, and says so in the tool's options", async () => {
    const studio = await openBag();
    const user = userEvent.setup();
    press(FRONT_MIDDLE);
    await user.click(await screen.findByRole("button", { name: "Hình" }));

    expect(studio.state().tool).toBe("shape");
    expect(studio.state().target).toEqual(FRONT_MIDDLE);
    expect(screen.getByText(/sẽ nằm ở chỗ vừa bấm trên Mặt trước/)).toBeInTheDocument();
    // The keyboard goes on in the options, where the shape is picked.
    const options = document.querySelector(`[data-slot="${PANEL_BODY}"]`);
    await waitFor(() => expect(options).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Bỏ" }));
    expect(studio.state().target).toBeNull();
  });

  it("forgets the place when the menu is left", async () => {
    const studio = await openBag();
    const user = userEvent.setup();
    press(FRONT_MIDDLE);
    await screen.findByText("Thêm vào Mặt trước");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("Thêm vào Mặt trước")).toBeNull());
    expect(studio.state().target).toBeNull();
    expect(studio.on("FRONT")).toHaveLength(0);
    // The studio's keys go on working.
    await waitFor(() => expect(stage()).toHaveFocus());
  });

  it("puts a text at once with the text tool in hand", async () => {
    const studio = await openBag();
    act(() => studio.services().editor.setTool("text"));
    press(FRONT_MIDDLE);
    expect(studio.on("FRONT")[0]).toMatchObject({ type: "text", placement: FRONT_MIDDLE });
    expect(screen.queryByText(/^Thêm vào/)).toBeNull();
  });

  it("opens the text that is pressed with the text tool in hand, and lays none over it", async () => {
    const studio = await openBag(withText());
    act(() => studio.services().editor.setTool("text"));
    press(FRONT_MIDDLE);
    expect(textField()).toHaveValue("Mộc Trà");
    expect(studio.on("FRONT")).toHaveLength(1);
    expect(studio.state()).toMatchObject({ tool: "select", selectedId: "name", target: null });
  });

  it("puts a picture over what is pressed with that tool in hand", async () => {
    const studio = await openBag(withText());
    act(() => studio.services().editor.setTool("image"));
    press(FRONT_MIDDLE);
    expect(studio.state()).toMatchObject({ tool: "image", selectedId: null, target: FRONT_MIDDLE });
    expect(screen.getByText(/sẽ nằm ở chỗ vừa bấm trên Mặt trước/)).toBeInTheDocument();
  });

  it("offers nothing beside the product, on a face that is not printed, or on a design that is only looked at", async () => {
    const studio = await openBag();
    under.face = null;
    press(FRONT_MIDDLE);
    expect(studio.state().target).toBeNull();

    // The bag's draft prints its front only (`ONE_SIDE`).
    under.face = "LEFT";
    press({ u: 40, v: 140 });
    expect(studio.state().activeSurface).toBe("LEFT");
    expect(studio.state().target).toBeNull();

    act(() => studio.services().editor.setReadOnly(true));
    under.face = "FRONT";
    press(FRONT_MIDDLE);
    expect(studio.state().activeSurface).toBe("FRONT");
    expect(studio.state().target).toBeNull();
    expect(screen.queryByText(/^Thêm vào/)).toBeNull();
  });
});

describe("a text on the 3D product", () => {
  /** The second click of a double click, and the event a browser sends after it. */
  const again = (point: SurfacePoint) => {
    pointer("pointerDown", point);
    pointer("pointerUp", point);
    fireEvent.click(product(), { ...at(point), detail: 2 });
    fireEvent.doubleClick(product(), at(point));
  };

  it("opens for typing on a double click, wherever a turning product has taken it by then", async () => {
    const studio = await openBag(withText());
    press(FRONT_MIDDLE);
    expect(textField()).toBeNull();
    under.face = null;
    again(FRONT_MIDDLE);
    expect(studio.state().selectedId).toBe("name");
    expect(textField()).toHaveValue("Mộc Trà");
  });

  it("does not open in full screen, where the field would take what is typed unseen", async () => {
    const studio = await openBag(withText());
    const user = userEvent.setup();
    const view = screen.getByRole("region", { name: "Xem trước sản phẩm" });
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => view });
    try {
      act(() => void document.dispatchEvent(new Event("fullscreenchange")));
      press(FRONT_MIDDLE);
      again(FRONT_MIDDLE);
      await user.keyboard("{Enter}");
      expect(studio.state().selectedId).toBe("name");
      expect(textField()).toBeNull();
      // Nor is anything put there: neither the tools nor their options are on screen.
      act(() => studio.services().editor.setTool("text"));
      press({ u: 160, v: 60 });
      expect(studio.on("FRONT")).toHaveLength(1);
    } finally {
      Reflect.deleteProperty(document, "fullscreenElement");
    }
  });
});

describe("moving on the 3D product", () => {
  const withLogo = () =>
    addElement(emptyDocument(bagM), "FRONT", {
      ...LOGO,
      placement: { ...LOGO.placement, ...FRONT_MIDDLE },
    });

  it("gives the keys to the drawing: Delete takes away what was pressed", async () => {
    const studio = await openBag(withLogo());
    // The press would take the focus from the drawing again.
    expect(pointer("pointerDown", FRONT_MIDDLE).defaultPrevented).toBe(true);
    pointer("pointerUp", FRONT_MIDDLE);
    fireEvent.click(product(), at(FRONT_MIDDLE));
    expect(stage()).toHaveFocus();
    await userEvent.setup().keyboard("{Delete}");
    expect(studio.on("FRONT")).toEqual([]);
  });

  it("selects the element that is pressed, and turns the product while it is not selected", async () => {
    const studio = await openBag(withLogo());
    pointer("pointerDown", FRONT_MIDDLE);
    expect(built[0]!.hold).not.toHaveBeenCalled();
    pointer("pointerUp", FRONT_MIDDLE);
    fireEvent.click(product(), at(FRONT_MIDDLE));
    expect(studio.state().selectedId).toBe("logo");
    expect(studio.state().target).toBeNull();
  });

  it("moves the selected element with the pointer, as one step to undo, and holds the product still", async () => {
    const studio = await openBag(withLogo());
    press(FRONT_MIDDLE);
    const placement = () => studio.on("FRONT")[0]!.placement;

    pointer("pointerDown", { u: 155, v: 145 });
    expect(built[0]!.hold).toHaveBeenLastCalledWith(true);
    pointer("pointerMove", { u: 125, v: 115 });
    pointer("pointerMove", { u: 105, v: 105 });
    pointer("pointerUp", { u: 105, v: 105 });

    expect(built[0]!.hold).toHaveBeenLastCalledWith(false);
    expect(placement()).toMatchObject({ u: 110, v: 110 });
    act(() => studio.services().editor.undo());
    expect(placement()).toMatchObject(FRONT_MIDDLE);
  });

  it("does not follow the pointer to another face, and stops when the button was let go elsewhere", async () => {
    const studio = await openBag(withLogo());
    press(FRONT_MIDDLE);
    pointer("pointerDown", FRONT_MIDDLE);
    under.face = "RIGHT";
    pointer("pointerMove", { u: 20, v: 100 });
    expect(studio.on("FRONT")[0]!.placement).toMatchObject(FRONT_MIDDLE);

    under.face = "FRONT";
    pointer("pointerMove", { u: 100, v: 100 }, 0);
    expect(built[0]!.hold).toHaveBeenLastCalledWith(false);
    pointer("pointerMove", { u: 90, v: 90 });
    expect(studio.on("FRONT")[0]!.placement).toMatchObject(FRONT_MIDDLE);
  });
});

describe("dropping a picture on the 3D product", () => {
  function drag(type: "dragOver" | "drop", point: SurfacePoint, file: File, target = product()) {
    const dataTransfer = { types: ["Files"], files: [file], getData: () => "", dropEffect: "" };
    const event = createEvent[type](target, { dataTransfer });
    Object.defineProperties(event, { clientX: { value: point.u }, clientY: { value: point.v } });
    fireEvent(target, event);
    return { event, dataTransfer };
  }
  const PICTURE = () => new File([pngBytes(400, 200)], "logo.png", { type: "image/png" });

  it("puts a file from the computer on the face under it, centred where it was let go", async () => {
    const studio = await openBag();
    const over = drag("dragOver", FRONT_MIDDLE, PICTURE());
    expect(over.event.defaultPrevented).toBe(true);
    expect(over.dataTransfer.dropEffect).toBe("copy");

    drag("drop", FRONT_MIDDLE, PICTURE());
    expect(screen.getByText("Đang tải ảnh lên…")).toBeInTheDocument();
    await waitFor(() => expect(studio.on("FRONT")).toHaveLength(1), { timeout: 4000 });
    expect(studio.on("FRONT")[0]).toMatchObject({ type: "image", placement: FRONT_MIDDLE });
    expect(screen.queryByText("Đang tải ảnh lên…")).toBeNull();
  });

  it("takes a file with the brush in hand too", async () => {
    const studio = await openBag();
    act(() => studio.services().editor.setTool("brush"));
    expect(drag("dragOver", FRONT_MIDDLE, PICTURE()).dataTransfer.dropEffect).toBe("copy");
    drag("drop", FRONT_MIDDLE, PICTURE());
    await waitFor(() => expect(studio.on("FRONT")).toHaveLength(1), { timeout: 4000 });
  });

  it("turns a second file away while the first is on its way, and does not let the browser open it", async () => {
    const studio = await openBag();
    drag("drop", FRONT_MIDDLE, PICTURE());
    const over = drag("dragOver", FRONT_MIDDLE, PICTURE());
    expect(over.event.defaultPrevented).toBe(true);
    expect(over.dataTransfer.dropEffect).toBe("none");
    await waitFor(() => expect(studio.on("FRONT")).toHaveLength(1), { timeout: 4000 });
  });

  it("does not let the browser open a file let go beside the views", async () => {
    await openBag();
    const beside = screen.getByRole("banner");
    expect(drag("dragOver", FRONT_MIDDLE, PICTURE(), beside).event.defaultPrevented).toBe(true);
    expect(drag("drop", FRONT_MIDDLE, PICTURE(), beside).event.defaultPrevented).toBe(true);
  });

  it("takes nothing beside the product, and does not let the browser open the file either", async () => {
    const studio = await openBag();
    under.face = null;
    expect(drag("dragOver", FRONT_MIDDLE, PICTURE()).dataTransfer.dropEffect).toBe("none");
    expect(drag("drop", FRONT_MIDDLE, PICTURE()).event.defaultPrevented).toBe(true);
    expect(studio.on("FRONT")).toHaveLength(0);
  });

  it("says why a file is not on the design", async () => {
    await openBag();
    drag("drop", FRONT_MIDDLE, new File(["x"], "bao-gia.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Định dạng không được hỗ trợ");
  });

  it("takes nothing on a design that is only looked at, nor does the browser", async () => {
    await designBackend();
    const studio = await openStudio(MOCK_DESIGN_IDS.approved);
    under.face = "BODY";
    const before = studio.on("BODY").length;
    expect(drag("dragOver", { u: 100, v: 50 }, PICTURE()).dataTransfer.dropEffect).toBe("none");
    expect(drag("drop", { u: 100, v: 50 }, PICTURE()).event.defaultPrevented).toBe(true);
    expect(studio.on("BODY")).toHaveLength(before);
  });
});
