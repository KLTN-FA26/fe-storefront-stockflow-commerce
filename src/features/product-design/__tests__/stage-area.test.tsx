import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { settle } from "@/test/fake-backend";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { COLOR_DISCLAIMER } from "../components/color-disclaimer";
import { StudioBodySkeleton } from "../components/studio/studio-skeleton";
import { designKeys } from "../queries";
import { cupWithText, designBackend, submitElsewhere } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

/** jsdom has no WebGL: the engine's viewer is replaced by a fake (as in studio-viewer.test). */
vi.mock("../engine", async (importOriginal) => {
  const engine = await importOriginal<typeof import("../engine")>();
  class FakeViewer {
    readonly focusSurface = vi.fn();
    readonly setHomeAround = vi.fn();
    readonly setSideAround = vi.fn();
    readonly dispose = vi.fn();
    readonly setModel = vi.fn();
    readonly setSurfaceTexture = vi.fn();
    readonly setAutoRotate = vi.fn();
    readonly resetView = vi.fn();
    readonly zoomBy = vi.fn();
    readonly pick = vi.fn(() => null);
    readonly setMarks = vi.fn();
    readonly hold = vi.fn();
    readonly scale = 3;
    on() {
      return () => undefined;
    }
  }
  return { ...engine, isWebGLAvailable: () => true, ProductViewer: FakeViewer };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

// Each test renders the whole studio over the design mock (~0.2 s a request).
vi.setConfig({ testTimeout: 20_000 });
const OPENED = { timeout: 4000 };

beforeEach(() => {
  signIn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

async function open(id: string) {
  await designBackend();
  renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
  await screen.findByRole("img", { name: /Mô hình 3D của sản phẩm/ }, OPENED);
}
const product = () => screen.getByRole("region", { name: "Xem trước sản phẩm" });
const drawing = () => screen.getByRole("region", { name: "Khung thiết kế" });
const line = () => screen.getByRole("separator", { name: "Chia chỗ cho bản vẽ và sản phẩm 3D" });
const hideButton = () => screen.getByRole("button", { name: "Ẩn 3D" });
const showButton = () => screen.getByRole("button", { name: "Hiện 3D" });

describe("the drawing and the 3D product, side by side", () => {
  it("shows both from the start, the drawing a little larger, with the colour line once for the two", async () => {
    await open(MOCK_DESIGN_IDS.draft);

    expect(product()).not.toHaveClass("hidden");
    expect(drawing()).toHaveStyle({ flexBasis: "56%" });
    // The other one belongs to the product's full screen, where the line under both is out of sight.
    const [shared, ...others] = screen
      .getAllByText(COLOR_DISCLAIMER)
      .filter((text) => !product().contains(text));
    expect(shared).toBeInTheDocument();
    expect(others).toEqual([]);
    expect(within(product()).getByText(COLOR_DISCLAIMER)).toHaveClass("hidden");
  });

  it("gives one of them more room with the arrow keys, up to a limit, and Enter puts the line back", async () => {
    const user = userEvent.setup();
    await open(MOCK_DESIGN_IDS.draft);
    act(() => line().focus());

    await user.keyboard("{ArrowRight}");
    expect(line()).toHaveAttribute("aria-valuenow", "60");
    expect(drawing()).toHaveStyle({ flexBasis: "60%" });
    await user.keyboard("{ArrowRight>9/}");
    expect(line()).toHaveAttribute("aria-valuenow", line().getAttribute("aria-valuemax"));
    await user.keyboard("{Home}{ArrowLeft}");
    expect(line()).toHaveAttribute("aria-valuenow", line().getAttribute("aria-valuemin"));

    await user.keyboard("{Enter}");
    expect(line()).toHaveAttribute("aria-valuenow", "56");
  });

  it("follows the pointer that holds the line, from where it was taken, and nothing after it is let go", async () => {
    await open(MOCK_DESIGN_IDS.draft);
    vi.spyOn(line().parentElement!, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 1000,
    } as DOMRect);
    const at = () => Number(line().getAttribute("aria-valuenow"));

    fireEvent.pointerMove(line(), { clientX: 400 });
    expect(at()).toBe(56); // passing over it moves nothing

    fireEvent.pointerDown(line(), { clientX: 665, button: 0 }); // 5 px right of the line
    fireEvent.pointerMove(line(), { clientX: 605 });
    expect(at()).toBe(50);
    fireEvent.pointerMove(line(), { clientX: 5000 });
    expect(at()).toBe(68);
    fireEvent.pointerUp(line());
    fireEvent.pointerMove(line(), { clientX: 500 });
    expect(at()).toBe(68);

    fireEvent.doubleClick(line());
    expect(at()).toBe(56);
  });

  it("hides the product and shows it again on the same nodes, the focus going with it", async () => {
    const user = userEvent.setup();
    await open(MOCK_DESIGN_IDS.draft);
    const nodes = [drawing(), product()];
    const model = screen.getByRole("img", { name: /Mô hình 3D/ });
    const sheet = screen.getByRole("img", { name: /^Bản thiết kế/ });
    await user.click(screen.getByRole("button", { name: "Phóng to" }));
    const zoom = screen.getByLabelText("Mức phóng").textContent;

    await user.click(hideButton());
    expect(nodes[1]).toHaveClass("hidden");
    expect(nodes[0]).toHaveClass("flex-1");
    expect(screen.queryByRole("separator")).toBeNull();
    expect(showButton()).toHaveFocus();
    expect(showButton()).toHaveClass("min-h-11");

    await user.click(showButton());
    expect([drawing(), product()]).toEqual(nodes);
    expect(product()).not.toHaveClass("hidden");
    expect(screen.getByRole("img", { name: /Mô hình 3D/ })).toBe(model);
    expect(screen.getByRole("img", { name: /^Bản thiết kế/ })).toBe(sheet);
    expect(screen.getByLabelText("Mức phóng").textContent).toBe(zoom);
    expect(hideButton()).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Hiện 3D" })).toBeNull();
  });

  it("every control of the product is a named button that Tab reaches, and none lies over it", async () => {
    const user = userEvent.setup();
    await open(MOCK_DESIGN_IDS.draft);
    const buttons = within(product()).getAllByRole("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Thu nhỏ sản phẩm",
      "Phóng to sản phẩm",
      "Nhìn thẳng",
      "Trải phẳng",
      "Tự xoay",
      "Toàn màn hình",
      "Ẩn 3D",
    ]);
    act(() => line().focus());
    for (const button of buttons) {
      await user.tab();
      expect(document.activeElement).toBe(button);
    }
    const model = within(product()).getByRole("img", { name: /Mô hình 3D/ });
    expect(within(model.parentElement!).queryByRole("button")).toBeNull();
  });

  it("leaves full screen before the product is hidden", async () => {
    const user = userEvent.setup();
    await open(MOCK_DESIGN_IDS.draft);
    const exit = vi.fn(async () => undefined);
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: product });
    Object.defineProperty(document, "exitFullscreen", { configurable: true, value: exit });
    try {
      await user.click(hideButton());
      expect(exit).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(document, "fullscreenElement");
      Reflect.deleteProperty(document, "exitFullscreen");
    }
  });

  it("a design that turns read-only shows a hidden product again, the larger of the two, on the same nodes", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    const id = await cupWithText(store);
    const { client } = renderWithProviders(<DesignStudio designId={id} fonts={TEST_FONTS} />);
    const model = await screen.findByRole("img", { name: /Mô hình 3D/ }, OPENED);
    const nodes = [drawing(), product()];
    await user.click(hideButton());

    // Another tab submits it; the studio reads it again, as its status poll would.
    await submitElsewhere(store, id);
    await act(() => client.invalidateQueries({ queryKey: designKeys.detail(id) }));
    await screen.findByRole("group", { name: "Bảng" }, OPENED);

    expect([drawing(), product()]).toEqual(nodes);
    expect(screen.getByRole("img", { name: /Mô hình 3D/ })).toBe(model);
    expect(nodes[1]).not.toHaveClass("hidden");
    expect(drawing()).toHaveStyle({ flexBasis: "43%" });
    expect(screen.queryByRole("button", { name: /^(Ẩn|Hiện) 3D$/ })).toBeNull();

    // The review returns it: a draft again, as the customer had left it.
    settle(await store.simulateReturn(id, { reason: "Logo quá nhỏ" }));
    await act(() => client.invalidateQueries({ queryKey: designKeys.detail(id) }));
    await screen.findByRole("group", { name: "Công cụ" }, OPENED);
    expect(nodes[1]).toHaveClass("hidden");
    await user.click(showButton());
    expect(drawing()).toHaveStyle({ flexBasis: "56%" });
    expect(screen.getByRole("img", { name: /Mô hình 3D/ })).toBe(model);
  });
});

describe("StudioBodySkeleton", () => {
  it("has the bar strip, the rail, the drawing and the product beside it", () => {
    renderWithProviders(<StudioBodySkeleton />);

    expect(screen.getByTestId("skeleton-context-bar")).toBeInTheDocument();
    expect(screen.getByTestId("skeleton-rail")).toHaveClass("w-18");
    expect(screen.getByTestId("skeleton-stage")).toHaveStyle({ flexBasis: "56%" });
    expect(screen.getByTestId("skeleton-stage").nextElementSibling).toBe(
      screen.getByTestId("skeleton-preview"),
    );
  });
});
