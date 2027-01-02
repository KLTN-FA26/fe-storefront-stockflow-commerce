import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_CONFIGS } from "@/lib/api/mock-fixtures/design-print-configs";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { MODEL_WAIT_MS } from "../components/studio/product-picture";

import {
  cupWithText,
  designBackend,
  draftIn,
  STUDIO_PRODUCTS,
  submitElsewhere,
} from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// Owner decision 2026-12-26: the studio of a product with a 3D file opens once the file is in, with the cup behind the
// frame; a file that fails or takes over 15 s opens it with the model built from the template's figures. A product
// without a file, a device without 3D and a design only looked at are never held up.

type Fake = {
  emit(status: "loading" | "ready" | "failed"): void;
  productPicture: ReturnType<typeof vi.fn>;
};
const env = vi.hoisted(() => ({ built: [] as unknown[], webgl: true }));
const viewer = () => env.built.at(-1) as Fake;

vi.mock("../engine", async (importOriginal) => {
  const engine = await importOriginal<typeof import("../engine")>();
  class FakeViewer {
    private readonly listeners = new Set<(state: { status: string }) => void>();
    readonly productPicture = vi.fn(async () => ({
      blob: new Blob([new Uint8Array([6])]),
      extent: { halfWidthMm: 46, topMm: 116, bottomMm: -4 },
    }));
    readonly focusSurface = vi.fn();
    readonly setHomeAround = vi.fn();
    readonly setSideAround = vi.fn();
    readonly dispose = vi.fn();
    readonly setModel = vi.fn((_t: unknown, _s: unknown, file?: unknown) => {
      if (file) this.emit("loading");
    });
    readonly setSurfaceTexture = vi.fn();
    readonly setAutoRotate = vi.fn();
    readonly resetView = vi.fn();
    readonly pick = vi.fn(() => null);
    constructor() {
      env.built.push(this);
    }
    on(event: string, listener: (state: { status: string }) => void) {
      if (event === "model3d") this.listeners.add(listener);
      return () => void this.listeners.delete(listener);
    }
    emit(status: string) {
      for (const listener of [...this.listeners]) listener({ status });
    }
  }
  return {
    ...engine,
    isWebGLAvailable: () => env.webgl,
    ProductViewer: FakeViewer,
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 20_000 });

const OPENED = { timeout: 4000 };
const WAITING = "Đang chuẩn bị ly của bạn…";
const cupConfig = MOCK_PRINT_CONFIGS[STUDIO_PRODUCTS.cup.sku];
const [screenOneSide] = MOCK_PRINT_OPTIONS;

beforeEach(() => {
  env.built.length = 0;
  env.webgl = true;
  signIn();
  if (cupConfig && screenOneSide)
    cupConfig.printOptions = [
      { ...screenOneSide, frameWidthMm: 60, taperedCupArtwork: "RECT_MEDIAN" },
    ];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  // jsdom has no object URLs and decodes no image.
  let pictures = 0;
  URL.createObjectURL = vi.fn(() => `blob:cup-${(pictures += 1)}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
  if (cupConfig) delete cupConfig.printOptions;
  vi.useRealTimers();
  vi.restoreAllMocks();
  signOut();
});

async function openCup() {
  const { store } = await designBackend();
  const id = await draftIn(store, STUDIO_PRODUCTS.cup);
  const view = renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
  return { store, id, ...view };
}
const stage = () => screen.findByRole("group", { name: /^Khung vẽ/ }, OPENED);
const covered = (element: HTMLElement) => element.closest("[inert]") !== null;
const cup = () => document.querySelector("[data-cup-behind] img");

describe("the wait for the product's 3D file", () => {
  it("covers the studio until the file is in, then opens it with the cup behind the frame", async () => {
    await openCup();
    expect(await screen.findByText(WAITING, undefined, OPENED)).toBeInTheDocument();
    expect(covered(await stage())).toBe(true);
    expect(cup()).toBeNull();

    act(() => viewer().emit("ready"));

    await waitFor(() => expect(screen.queryByText(WAITING)).not.toBeInTheDocument());
    expect(covered(await stage())).toBe(false);
    expect(cup()).toHaveAttribute("src", expect.stringMatching(/^blob:/));
  });

  it("shows no cup between both sides of a two-side print", async () => {
    if (cupConfig && screenOneSide)
      cupConfig.printOptions = [
        {
          ...screenOneSide,
          printLayout: "TWO_SIDES",
          frameWidthMm: 60,
          taperedCupArtwork: "RECT_MEDIAN",
        },
      ];
    await openCup();
    await screen.findByText(WAITING, undefined, OPENED);
    act(() => viewer().emit("ready"));
    await waitFor(() => expect(cup()).not.toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Xem cả vòng ly" }));
    expect(cup()).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Chỉ ô in" }));
    expect(cup()).not.toBeNull();
  });

  it("stands a cup one sees through against the 3D view's ground, not a strip of it under the frame", async () => {
    const model = cupConfig?.template.model;
    if (model?.kind !== "parametric-cup") throw new Error("not a cup");
    const { material } = model;
    model.material = "pet-clear";
    try {
      await openCup();
      await screen.findByText(WAITING, undefined, OPENED);
      act(() => viewer().emit("ready"));
      await waitFor(() => expect(cup()).not.toBeNull());
      expect((await stage()).style.backgroundColor).not.toBe("");
      expect(document.querySelector("[data-cup-behind]")!.children).toHaveLength(1); // the cup only
    } finally {
      model.material = material;
    }
  });

  it("opens without the cup when no picture could be taken of it", async () => {
    await openCup();
    await screen.findByText(WAITING, undefined, OPENED);
    viewer().productPicture.mockRejectedValue(new Error("no memory"));
    act(() => viewer().emit("ready"));
    await waitFor(() => expect(screen.queryByText(WAITING)).not.toBeInTheDocument());
    expect(cup()).toBeNull();
  });

  it("opens with the plain cup, the same in both views, when the file fails", async () => {
    await openCup();
    await screen.findByText(WAITING, undefined, OPENED);
    act(() => viewer().emit("failed"));

    await waitFor(() => expect(screen.queryByText(WAITING)).not.toBeInTheDocument());
    expect(covered(await stage())).toBe(false);
    expect(cup()).toHaveAttribute("src", "blob:cup-1");
    expect(viewer().productPicture).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Không mở được|Không tải được/)).not.toBeInTheDocument();
  });

  it("opens with the plain cup after 15 s, and shows the file's own once it is in after all", async () => {
    const later = vi.spyOn(globalThis, "setTimeout");
    await openCup();
    await screen.findByText(WAITING, undefined, OPENED);
    expect(MODEL_WAIT_MS).toBe(15_000);
    const limit = later.mock.calls.find(([, ms]) => ms === MODEL_WAIT_MS)?.[0] as () => void;
    act(() => limit());
    await waitFor(() => expect(screen.queryByText(WAITING)).not.toBeInTheDocument());
    expect(cup()).toHaveAttribute("src", "blob:cup-1");

    act(() => viewer().emit("ready"));
    await waitFor(() => expect(cup()).toHaveAttribute("src", "blob:cup-2"));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:cup-1");
    expect(screen.queryByText(WAITING)).not.toBeInTheDocument();
  });

  it("keeps the file's picture when a later read of the file fails", async () => {
    await openCup();
    await screen.findByText(WAITING, undefined, OPENED);
    act(() => viewer().emit("ready"));
    await waitFor(() => expect(cup()).toHaveAttribute("src", "blob:cup-1"));
    act(() => viewer().emit("failed"));
    expect(viewer().productPicture).toHaveBeenCalledTimes(1);
    expect(cup()).toHaveAttribute("src", "blob:cup-1");
  });

  it("holds up no product without a file", async () => {
    await designBackend();
    renderWithProviders(<DesignStudio designId={MOCK_DESIGN_IDS.draft} fonts={TEST_FONTS} />);
    expect(covered(await stage())).toBe(false);
    expect(screen.queryByText(/Đang chuẩn bị/)).not.toBeInTheDocument();
    expect(cup()).toBeNull(); // a bag: no picture behind its faces
  });

  it("holds up no device without 3D", async () => {
    env.webgl = false;
    await openCup();
    expect(covered(await stage())).toBe(false);
    expect(screen.queryByText(WAITING)).not.toBeInTheDocument();
  });

  it("holds up no design that is only looked at, and shows it even when the file fails", async () => {
    const { store } = await designBackend();
    const id = await cupWithText(store);
    await submitElsewhere(store, id);
    renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
    expect(covered(await stage())).toBe(false);
    act(() => viewer().emit("failed"));
    expect(await stage()).toBeInTheDocument();
    expect(viewer().productPicture).toHaveBeenCalledTimes(1); // the cup built from its figures
  });
});
