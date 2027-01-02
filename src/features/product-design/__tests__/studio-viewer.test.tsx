import { QueryClientProvider } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_CONFIGS, printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import type { LiveProduct } from "../components/studio/use-live-product";
import { COLOR_DISCLAIMER } from "../components/color-disclaimer";
import { setBackground } from "../engine";
import { designKeys, printConfigKeys } from "../queries";
import {
  cupWithText,
  designBackend,
  draftIn,
  STUDIO_PRODUCTS,
  submitElsewhere,
} from "./design-backend";
import { TEST_FONTS } from "./fixtures";

/** The viewers the studio built: jsdom has no WebGL, so the engine's viewer is replaced by a fake. */
const built = vi.hoisted(
  () =>
    [] as {
      focusSurface: ReturnType<typeof vi.fn>;
      setSideAround: ReturnType<typeof vi.fn>;
      resetView: ReturnType<typeof vi.fn>;
      zoomBy: ReturnType<typeof vi.fn>;
      setAutoRotate: ReturnType<typeof vi.fn>;
      setLid: ReturnType<typeof vi.fn>;
      dispose: ReturnType<typeof vi.fn>;
      setModel: ReturnType<typeof vi.fn>;
      whenModelReady: ReturnType<typeof vi.fn>;
      screenshot: ReturnType<typeof vi.fn>;
      turned: number;
      lose(): void;
      fail(): void;
      /** Says what the real viewer's `model3d` event says. */
      emit(state: { status: "loading" | "ready" | "failed"; code?: string }): void;
      /** Says how much room there is to zoom, as the real viewer's `zoom` event does. */
      room(room: { in: boolean; out: boolean }): void;
      /** Says whether there is a lid and whether it is up, as the real viewer's `lid` event does. */
      lid(lid: { present: boolean; open: boolean }): void;
      /** How many `model3d` listeners are registered right now. */
      listening(): number;
    }[],
);

vi.mock("../engine", async (importOriginal) => {
  const engine = await importOriginal<typeof import("../engine")>();
  class FakeViewer {
    private onLost: (() => void) | undefined;
    private onError: ((error?: unknown) => void) | undefined;
    private onZoom: ((room: unknown) => void) | undefined;
    private onLid: ((lid: unknown) => void) | undefined;
    private readonly onModel3d = new Set<(state?: unknown) => void>();
    readonly focusSurface = vi.fn();
    readonly setHomeAround = vi.fn();
    readonly setSideAround = vi.fn();
    readonly dispose = vi.fn();
    /** Like the real viewer: a file to load says "loading" at once, inside the call. */
    readonly setModel = vi.fn((_template: unknown, _surfaces: unknown, model3d?: unknown) => {
      if (model3d) this.emit({ status: "loading" });
    });
    readonly whenModelReady = vi.fn(async () => undefined);
    readonly screenshot = vi.fn(async () => new Blob([new Uint8Array([5])]));
    readonly productPicture = vi.fn(async () => ({
      blob: new Blob([new Uint8Array([6])]),
      extent: { halfWidthMm: 46, topMm: 115, bottomMm: -4 },
    }));
    readonly setSurfaceTexture = vi.fn();
    readonly setAutoRotate = vi.fn();
    readonly resetView = vi.fn();
    readonly zoomBy = vi.fn();
    readonly setLid = vi.fn();
    readonly pick = vi.fn(() => null);
    readonly setMarks = vi.fn();
    readonly hold = vi.fn();
    readonly scale = 3;
    turned = 0;
    constructor() {
      built.push(this);
    }
    on(event: string, listener: (value?: unknown) => void) {
      if (event === "contextlost") this.onLost = listener;
      if (event === "error") this.onError = listener;
      if (event === "zoom") this.onZoom = listener;
      if (event === "lid") this.onLid = listener;
      if (event === "model3d") {
        this.onModel3d.add(listener);
        return () => void this.onModel3d.delete(listener);
      }
      return () => undefined;
    }
    emit(state: { status: string; code?: string }) {
      for (const listener of [...this.onModel3d]) listener(state);
    }
    room(room: { in: boolean; out: boolean }) {
      this.onZoom?.(room);
    }
    lid(lid: { present: boolean; open: boolean }) {
      this.onLid?.(lid);
    }
    listening() {
      return this.onModel3d.size;
    }
    lose() {
      this.onLost?.();
    }
    fail() {
      this.onError?.(new Error("A render failed"));
    }
  }
  return { ...engine, isWebGLAvailable: () => true, ProductViewer: FakeViewer };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

// Each test renders the whole studio over the design mock (~0.2 s a request).
vi.setConfig({ testTimeout: 20_000 });
const OPENED = { timeout: 4000 };

const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "requestFullscreen");
const requestFullscreen = vi.fn(async () => undefined);

beforeEach(() => {
  built.length = 0;
  // What one test has drawn would be offered to the next as an unsent draft.
  window.localStorage.clear();
  signIn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  // jsdom has no Fullscreen API.
  Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
    configurable: true,
    value: requestFullscreen,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  requestFullscreen.mockClear();
  if (original) Object.defineProperty(HTMLElement.prototype, "requestFullscreen", original);
  else delete (HTMLElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
  signOut();
});

/** jsdom lays nothing out: every element is given a size, and the observer that reports it. */
function layOut() {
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
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(500);
}

async function openBag() {
  await designBackend();
  renderWithProviders(<DesignStudio designId={MOCK_DESIGN_IDS.draft} fonts={TEST_FONTS} />);
  return screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
}

describe("ViewerHost with WebGL", () => {
  it("puts the whole preview in full screen, colour disclaimer included", async () => {
    const model = await openBag();

    await userEvent.click(screen.getByRole("button", { name: "Toàn màn hình" }));

    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    const shown = requestFullscreen.mock.contexts[0] as HTMLElement;
    expect(shown).toContainElement(model);
    expect(shown).toContainElement(within(shown).getByText(COLOR_DISCLAIMER));
  });

  it("turns the camera to the face chosen in the Mặt in group", async () => {
    await openBag();

    await userEvent.click(screen.getByRole("radio", { name: "Hông trái (không in)" }));

    expect(built.at(-1)?.focusSurface).toHaveBeenCalledWith("LEFT");
  });

  describe("of a cup printed on two sides", () => {
    const config = MOCK_PRINT_CONFIGS[STUDIO_PRODUCTS.cup.sku];
    const [option] = MOCK_PRINT_OPTIONS;
    beforeEach(() => {
      if (config && option)
        config.printOptions = [{ ...option, printLayout: "TWO_SIDES", frameWidthMm: 60 }];
    });
    afterEach(() => {
      if (config) delete config.printOptions;
    });

    it("turns to the side chosen on the drawing, and back", async () => {
      const user = userEvent.setup();
      const { store } = await designBackend();
      const id = await draftIn(store, STUDIO_PRODUCTS.cup);
      renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
      await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
      const viewer = built.at(-1)!;

      await user.click(await screen.findByRole("radio", { name: "Mặt sau" }));
      expect(viewer.setSideAround).toHaveBeenLastCalledWith(expect.closeTo(0.75, 6));

      await user.click(screen.getByRole("radio", { name: "Mặt trước" }));
      expect(viewer.setSideAround).toHaveBeenLastCalledWith(expect.closeTo(0.25, 6));
    });
  });

  it("zooms the product by steps, back to the front, and stops where there is no more room", async () => {
    const user = userEvent.setup();
    await openBag();
    const viewer = built.at(-1)!;
    const smaller = screen.getByRole("button", { name: "Thu nhỏ sản phẩm" });
    const larger = screen.getByRole("button", { name: "Phóng to sản phẩm" });

    await user.click(larger);
    expect(viewer.zoomBy).toHaveBeenLastCalledWith(1.25);
    await user.click(smaller);
    expect(viewer.zoomBy).toHaveBeenLastCalledWith(1 / 1.25);
    await user.click(screen.getByRole("button", { name: "Nhìn thẳng" }));
    expect(viewer.resetView).toHaveBeenCalledTimes(1);

    act(() => viewer.room({ in: false, out: true }));
    expect(larger).toBeDisabled();
    expect(smaller).toBeEnabled();
    act(() => viewer.room({ in: true, out: false }));
    expect(larger).toBeEnabled();
    expect(smaller).toBeDisabled();
  });

  it("opens and shuts the lid of a box, and offers neither for a product without one", async () => {
    const user = userEvent.setup();
    await openBag();
    const viewer = built.at(-1)!;
    const lidButton = () => screen.queryByRole("button", { name: /nắp/ });
    act(() => viewer.lid({ present: false, open: false }));
    expect(lidButton()).not.toBeInTheDocument();

    act(() => viewer.lid({ present: true, open: false }));
    await user.click(screen.getByRole("button", { name: "Mở nắp" }));
    expect(viewer.setLid).toHaveBeenLastCalledWith(true);

    act(() => viewer.lid({ present: true, open: true }));
    const shut = screen.getByRole("button", { name: "Đóng nắp" });
    // The same button with another word: the keyboard stays where it was.
    expect(shut).toHaveFocus();
    await user.click(shut);
    expect(viewer.setLid).toHaveBeenLastCalledWith(false);
  });

  it("lays a bag flat with every face named, opens the one pressed, and folds back to the same model", async () => {
    const user = userEvent.setup();
    layOut();
    await openBag();
    const viewer = built.at(-1)!;

    await user.click(screen.getByRole("button", { name: "Trải phẳng" }));
    const net = within(screen.getByRole("group", { name: "Các mặt trải phẳng" }));
    expect(net.getAllByRole("button").map((face) => face.textContent)).toEqual([
      "Mặt trước",
      "Hông phải (không in)",
      "Mặt sau (không in)",
      "Hông trái (không in)",
    ]);
    // The keyboard goes on from the button that takes it back.
    expect(screen.getByRole("button", { name: "Xem 3D" })).toHaveFocus();

    await user.click(net.getByRole("button", { name: "Mặt sau (không in)" }));
    expect(net.getByRole("button", { name: "Mặt sau (không in)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("group", { name: "Khung vẽ Mặt sau" })).toBeInTheDocument();
    expect(viewer.focusSurface).toHaveBeenLastCalledWith("BACK");

    await user.click(screen.getByRole("button", { name: "Xem 3D" }));
    expect(screen.queryByRole("group", { name: "Các mặt trải phẳng" })).toBeNull();
    expect(screen.getByRole("button", { name: "Trải phẳng" })).toHaveFocus();
    expect(viewer.dispose).not.toHaveBeenCalled();
    expect(built).toHaveLength(1);
  });

  it("gives the keyboard a button in sight when it is hidden and shown again while laid flat", async () => {
    const user = userEvent.setup();
    layOut();
    await openBag();
    await user.click(screen.getByRole("button", { name: "Trải phẳng" }));

    await user.click(screen.getAllByRole("button", { name: "Ẩn 3D" }).at(-1)!);
    await user.click(screen.getByRole("button", { name: "Hiện 3D" }));

    // The model's own strip lies under the laid-out product, out of sight: the last of the two is the one shown.
    const [under, shown] = screen.getAllByRole("button", { name: "Ẩn 3D" });
    expect(under).not.toHaveFocus();
    expect(shown).toHaveFocus();
  });

  it("keeps the viewer it built when the design turns read-only: no new WebGL context", async () => {
    const { store } = await designBackend();
    const id = await cupWithText(store);
    const { client } = renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
    await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
    const count = built.length;
    const viewer = built.at(-1)!;

    // Another tab submits it; the studio reads it again, as its status poll would.
    await submitElsewhere(store, id);
    await act(() => client.invalidateQueries({ queryKey: designKeys.detail(id) }));
    await screen.findByRole("group", { name: "Bảng" }, OPENED);

    expect(built).toHaveLength(count);
    expect(viewer.dispose).not.toHaveBeenCalled();
  });

  it("falls back to the flat preview when the WebGL context is lost for good", async () => {
    await openBag();
    const viewer = built.at(-1)!;

    act(() => viewer.lose());

    expect(screen.getByText("Preview 3D không khả dụng")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Mô hình 3D/ })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Xem trước sản phẩm" })).getByText(
        COLOR_DISCLAIMER,
      ),
    ).toBeInTheDocument();
    expect(viewer.dispose).toHaveBeenCalled();
  });

  it("falls back to the flat preview when a render fails", async () => {
    await openBag();
    const viewer = built.at(-1)!;

    act(() => viewer.fail());

    expect(screen.getByText("Preview 3D không khả dụng")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Mô hình 3D/ })).not.toBeInTheDocument();
    expect(viewer.dispose).toHaveBeenCalled();
  });
});

const LOADING = "Đang tải mô hình 3D…";
const FAILED = "Không tải được mô hình 3D, đang dùng mẫu thay thế";
const SAMPLE_MODEL = printConfigFor("ly-giay-2-lop-12oz", "CUP-PAPER-12OZ-WHT")!.model3d;

/** The model's own live region in the 3D card, the first: always there, with a text only while there is one. */
const previewStatus = () =>
  within(screen.getByRole("region", { name: "Xem trước sản phẩm" })).getAllByRole("status")[0]!;

async function openCupWithModel() {
  const { store } = await designBackend();
  const id = await cupWithText(store);
  const view = renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
  await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
  return { store, id, ...view };
}

/** The studio of another design in the same providers (what a route change renders). */
const studioOf = (client: ReturnType<typeof renderWithProviders>["client"], id: string) => (
  <QueryClientProvider client={client}>
    <NuqsTestingAdapter hasMemory searchParams="">
      <DesignStudio designId={id} fonts={TEST_FONTS} />
    </NuqsTestingAdapter>
  </QueryClientProvider>
);

describe("the .glb behind a signed link", () => {
  /** The design mock whose every answer signs another link to the product's file, as the server does. */
  async function openWithSignedLinks() {
    let signature = 0;
    const { store } = await designBackend({
      printConfigFor: (slug: string, sku: string) => {
        const config = printConfigFor(slug, sku);
        const url = `/models/sample-cup-12oz.glb?sig=${++signature}`;
        return config && { ...config, model3d: { ...SAMPLE_MODEL!, url } };
      },
    });
    const id = await cupWithText(store);
    const studio: { services?: StudioServices } = {};
    const { client } = renderWithProviders(
      <DesignStudio
        designId={id}
        fonts={TEST_FONTS}
        onServices={(services) => {
          studio.services = services;
        }}
      />,
    );
    await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
    const link = () => studio.services!.printConfig.model3d!.url;
    /** What coming back to the window does after a minute away: resolves once the studio has the new link. */
    const readAgain = async () => {
      const before = link();
      await act(() => client.invalidateQueries({ queryKey: printConfigKeys.design(id) }));
      await waitFor(() => expect(link()).not.toBe(before));
    };
    return { readAgain };
  }

  it("leaves the view as the customer turned it when the product is read again", async () => {
    const { readAgain } = await openWithSignedLinks();
    const count = built.length;
    const viewer = built.at(-1)!;
    act(() => viewer.emit({ status: "ready" }));

    await readAgain();

    expect(built).toHaveLength(count);
    expect(viewer.setModel).toHaveBeenCalledTimes(1);
    expect(viewer.dispose).not.toHaveBeenCalled();
  });

  it("tries the next link where the last one failed, on a view that goes on turning by itself", async () => {
    const user = userEvent.setup();
    const { readAgain } = await openWithSignedLinks();
    const first = built.at(-1)!;
    // The studio opens without the file (owner decision 2026-12-26): the customer works on the model built in its place.
    act(() => first.emit({ status: "failed", code: "LOAD_FAILED" }));
    await waitFor(() => expect(screen.queryByText(/^Đang chuẩn bị/)).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Tự xoay" }));
    act(() => first.room({ in: true, out: false }));

    await readAgain();

    const next = built.at(-1)!;
    expect(next).not.toBe(first);
    expect(first.dispose).toHaveBeenCalled();
    const [link] = next.setModel.mock.calls[0]!.slice(2) as [{ url: string }];
    expect(link.url).not.toBe((first.setModel.mock.calls[0]![2] as { url: string }).url);
    expect(next.setAutoRotate).toHaveBeenLastCalledWith(true);
    // The new view starts from its own size, not from what the last one said.
    expect(screen.getByRole("button", { name: "Thu nhỏ sản phẩm" })).toBeEnabled();
  });
});

describe("the status line of a .glb model", () => {
  it("hands the print configuration's file to the viewer, and shows the loading line", async () => {
    await openCupWithModel();
    const viewer = built.at(-1)!;

    expect(SAMPLE_MODEL).toEqual({
      url: "/models/sample-cup-12oz.glb",
      surfaces: [{ printAreaCode: "BODY", meshName: "print:BODY" }],
    });
    expect(viewer.setModel).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      SAMPLE_MODEL,
    );
    expect(previewStatus()).toHaveTextContent(LOADING);
    expect(screen.getByText(LOADING)).toBe(previewStatus());
  });

  it("clears the line when the model is ready, says nothing when it failed (the code-built model is a preview too), and shows loading again when it reloads", async () => {
    await openCupWithModel();
    const viewer = built.at(-1)!;

    act(() => viewer.emit({ status: "ready" }));
    expect(previewStatus()).toBeEmptyDOMElement(); // the region stays, with nothing in it
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();

    act(() => viewer.emit({ status: "failed", code: "LOAD_FAILED" }));
    expect(previewStatus()).toBeEmptyDOMElement();
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();

    act(() => viewer.emit({ status: "loading" }));
    expect(screen.getByText(LOADING)).toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  });

  it("shows no line and gives the viewer no file for a print configuration without one", async () => {
    await openBag();
    const viewer = built.at(-1)!;

    expect(viewer.setModel).toHaveBeenCalledWith(expect.anything(), expect.anything(), null);
    expect(previewStatus()).toBeEmptyDOMElement();
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  });

  it("does not carry a failure over to a design with no file", async () => {
    const { client, rerender } = await openCupWithModel();
    act(() => built.at(-1)!.emit({ status: "loading" }));
    expect(screen.getByText(LOADING)).toBeInTheDocument();

    rerender(studioOf(client, MOCK_DESIGN_IDS.draft)); // the bag
    await vi.waitFor(() => expect(screen.queryByText(FAILED)).not.toBeInTheDocument(), OPENED);
    await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  });

  it("starts at loading, not failed, for the next design that has a file", async () => {
    const { store, client, rerender } = await openCupWithModel();
    act(() => built.at(-1)!.emit({ status: "failed" }));
    const next = await cupWithText(store);

    rerender(studioOf(client, next));

    await screen.findByText(LOADING, undefined, OPENED);
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  });

  it("shows the line in a read-only design too", async () => {
    const { store } = await designBackend();
    const id = await cupWithText(store);
    await submitElsewhere(store, id);
    renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
    await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
    const viewer = built.at(-1)!;

    expect(screen.getByText(LOADING)).toBeInTheDocument();
    act(() => viewer.emit({ status: "failed" }));
    expect(previewStatus()).toBeEmptyDOMElement();
  });

  it("keeps the line while the view is hidden and shown again, on the same viewer", async () => {
    await openCupWithModel();
    const viewer = built.at(-1)!;
    const count = built.length;
    act(() => viewer.emit({ status: "failed" }));

    await userEvent.click(screen.getByRole("button", { name: "Ẩn 3D" }));
    act(() => viewer.emit({ status: "loading" })); // changes while the view is hidden
    await userEvent.click(screen.getByRole("button", { name: "Hiện 3D" }));

    expect(previewStatus()).toHaveTextContent(LOADING);
    expect(built).toHaveLength(count);
  });

  it("stops listening when the studio goes: nothing is set on an unmounted view", async () => {
    const { unmount } = await openCupWithModel();
    const viewer = built.at(-1)!;
    expect(viewer.listening()).toBe(1);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);

    unmount();

    expect(viewer.listening()).toBe(0);
    expect(viewer.dispose).toHaveBeenCalled();
    act(() => viewer.emit({ status: "failed" }));
    expect(errors).not.toHaveBeenCalled();
  });
});

describe("the studio's export renderer and the .glb", () => {
  async function servicesOf(open: () => Promise<string>) {
    const id = await open();
    let services: StudioServices | undefined;
    renderWithProviders(
      <DesignStudio
        designId={id}
        fonts={TEST_FONTS}
        onServices={(next) => void (services = next)}
      />,
    );
    await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
    return services!;
  }

  it("makes its preview wait for the model in the viewer on screen", async () => {
    const { store } = await designBackend();
    const services = await servicesOf(() => cupWithText(store));
    const viewer = built.at(-1)!;
    let swap!: () => void;
    viewer.whenModelReady.mockReturnValue(new Promise<void>((done) => (swap = done)));

    const pending = services.exportRenderer.preview(1024);
    await vi.waitFor(() => expect(viewer.whenModelReady).toHaveBeenCalled());
    expect(viewer.screenshot).not.toHaveBeenCalled();
    swap();

    expect([...(await pending)]).toEqual([5]);
  });

  it("does not wait when the print configuration has no file", async () => {
    await designBackend();
    const services = await servicesOf(async () => MOCK_DESIGN_IDS.draft);
    const viewer = built.at(-1)!;

    await services.exportRenderer.preview(1024);

    expect(viewer.whenModelReady).not.toHaveBeenCalled();
    expect(viewer.screenshot).toHaveBeenCalled();
  });
});

describe("the product in the customer's hand", () => {
  const holdIt = () => screen.getByRole("button", { name: "Cầm thử trên tay" });
  const giveBack = () => screen.getByRole("button", { name: /^Thả/ });
  async function openWithHand(id: string = MOCK_DESIGN_IDS.draft) {
    await designBackend();
    const studio: { services?: StudioServices } = {};
    const InHand = vi.fn(({ product, onClose }: { product: LiveProduct; onClose: () => void }) => (
      <button onClick={onClose}>Thả {product.title}</button>
    ));
    renderWithProviders(
      <DesignStudio
        designId={id}
        fonts={TEST_FONTS}
        onServices={(services) => {
          studio.services = services;
        }}
        InHand={InHand}
      />,
    );
    await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
    return { studio, held: () => InHand.mock.lastCall![0].product };
  }

  it("is offered only where the app can show it", async () => {
    await openBag();

    expect(screen.queryByRole("button", { name: "Cầm thử trên tay" })).not.toBeInTheDocument();
  });

  it("is the one being drawn, from the side being looked at; the view turns no more until it is given back", async () => {
    const user = userEvent.setup();
    const { held } = await openWithHand();
    const viewer = built.at(-1)!;
    await user.click(screen.getByRole("button", { name: "Tự xoay" }));
    viewer.turned = 1.2;

    await user.click(holdIt());

    expect(held()).toMatchObject({ model: { kind: "parametric-bag" }, turned: 1.2 });
    expect(viewer.setAutoRotate).toHaveBeenLastCalledWith(false);

    await user.click(giveBack());

    expect(screen.queryByRole("button", { name: /^Thả/ })).not.toBeInTheDocument();
    expect(viewer.setAutoRotate).toHaveBeenLastCalledWith(true);
  });

  it("tells of what is painted anew for as long as somebody listens", async () => {
    const { studio, held } = await openWithHand();
    await userEvent.click(holdIt());
    const painted = vi.fn();
    const hush = held().onPaint(painted);
    const paint = (color: "#112233" | "#445566") =>
      act(() =>
        studio.services!.editor.apply((doc) =>
          setBackground(doc, "FRONT", { kind: "color", color }),
        ),
      );

    paint("#112233");
    await waitFor(() => expect(painted).toHaveBeenCalledWith(expect.any(HTMLCanvasElement)));
    hush();
    painted.mockClear();
    paint("#445566");
    await new Promise((done) => setTimeout(done, 100));
    expect(painted).not.toHaveBeenCalled();
  });

  it("leaves the full screen, which would lie over it", async () => {
    const user = userEvent.setup();
    const exitFullscreen = vi.fn(async () => undefined);
    await openWithHand();
    await user.click(screen.getByRole("button", { name: "Toàn màn hình" }));
    const panel = requestFullscreen.mock.contexts[0] as HTMLElement;
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: panel });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreen,
    });
    act(() => void document.dispatchEvent(new Event("fullscreenchange")));

    await user.click(holdIt());

    expect(exitFullscreen).toHaveBeenCalledOnce();
    expect(giveBack()).toBeInTheDocument();
    delete (document as { fullscreenElement?: unknown }).fullscreenElement;
    delete (document as { exitFullscreen?: unknown }).exitFullscreen;
  });

  it("can be held too when the design may only be looked at", async () => {
    const { held } = await openWithHand(MOCK_DESIGN_IDS.pending);

    await userEvent.click(holdIt());

    expect(held().model.kind).toBe("parametric-cup");
  });
});
