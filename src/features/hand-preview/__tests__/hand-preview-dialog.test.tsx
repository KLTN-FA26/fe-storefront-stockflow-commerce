import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HandPreviewDialog } from "../components/hand-preview-dialog";

import { cup } from "./shop-things";

import type { PreviewState } from "../engine/preview";
import type { Product } from "../engine/things";

const engine = vi.hoisted(() => ({
  broken: false,
  made: [] as {
    places: { canvas: HTMLElement; camera: HTMLElement };
    tell: (state: unknown) => void;
    open: ReturnType<typeof vi.fn>;
    shut: ReturnType<typeof vi.fn>;
    take: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
    size: number;
    spin: { auto: boolean; push: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };
  }[],
}));
vi.mock("../engine/preview", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../engine/preview")>()),
  HandPreview: class {
    open = vi.fn(() => Promise.resolve());
    shut = vi.fn();
    take = vi.fn(() => Promise.resolve());
    resize = vi.fn();
    dispose = vi.fn();
    size = 1;
    spin = { auto: false, push: vi.fn(), release: vi.fn() };
    constructor(
      readonly places: { canvas: HTMLElement; camera: HTMLElement },
      _folder: string,
      readonly tell: (state: unknown) => void,
    ) {
      if (engine.broken) throw new Error("No WebGL here");
      engine.made.push(this);
    }
  },
}));

const product: Product = {
  name: "Ly cà phê",
  body: cup.body,
  build: () => Promise.reject(new Error("Not built in this test")),
};

/** A page with the button that opens it. */
function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Cầm thử</button>
      {open ? (
        <HandPreviewDialog product={product} folder="/files/" onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
const show = async () => {
  const view = render(<Page />);
  await userEvent.click(screen.getByRole("button", { name: "Cầm thử" }));
  await screen.findByRole("heading", { name: /Cầm thử trên tay|Trình duyệt này/ });
  return { ...view, one: engine.made.at(-1)! };
};
const say = (one: { tell: (state: unknown) => void }, state: Partial<PreviewState>) =>
  act(() =>
    one.tell({
      camera: "on",
      drawn: true,
      tracker: "ready",
      thing: "wrap",
      holding: false,
      low: false,
      ...state,
    }),
  );

describe("the hand preview", () => {
  beforeEach(() => {
    engine.made.length = 0;
    engine.broken = false;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  it("says what happens with the picture before it asks for the camera", async () => {
    const { one } = await show();
    expect(screen.getByRole("dialog", { name: "Cầm thử Ly cà phê trên tay" })).toBeInTheDocument();
    expect(screen.getByText(/không lưu và không gửi đi đâu/)).toBeInTheDocument();
    expect(one.take).toHaveBeenCalledWith(product);
    expect(one.open).not.toHaveBeenCalled();
    // the button to go on with has the focus
    await userEvent.keyboard("{Enter}");
    expect(one.open).toHaveBeenCalledOnce();
  });

  it.each([
    ["refused", "Trang chưa được dùng camera"],
    ["missing", "Không thấy camera nào"],
    ["busy", "Camera đang bận"],
    ["failed", "Camera chưa mở được"],
  ] as const)(
    "answers kindly when the camera is %s, and lets one try again",
    async (camera, words) => {
      const { one } = await show();
      say(one, { camera: "opening" });
      say(one, { camera });
      expect(screen.getByRole("heading", { name: words })).toBeInTheDocument();
      // the keyboard is where it was before the browser asked
      expect(screen.getByRole("button", { name: "Bật lại" })).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      expect(one.open).toHaveBeenCalledOnce();
    },
  );

  it("says so where the browser cannot draw, and can be closed", async () => {
    engine.broken = true;
    await show();
    expect(
      screen.getByRole("heading", { name: "Trình duyệt này chưa dùng được" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bật lại" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the camera's own picture until the first one is drawn", async () => {
    const { one } = await show();
    const { canvas, camera } = one.places;
    say(one, { drawn: false });
    expect(camera).not.toHaveClass("invisible");
    expect(canvas).toHaveClass("invisible");
    expect(screen.getByText("Đang chuẩn bị…")).toBeInTheDocument();
    say(one, {});
    expect(camera).toHaveClass("invisible");
    expect(canvas).not.toHaveClass("invisible");
    expect(canvas).toHaveFocus();
    expect(screen.queryByText("Đang chuẩn bị…")).not.toBeInTheDocument();
  });

  it.each([
    ["wrap", "Khum tay như đang cầm ly"],
    ["palm", "Ngửa lòng bàn tay như đang bưng"],
    ["hang", /đưa tay lên cao như đang xách/],
  ] as const)("tells how to hold a thing (%s) only while none is held", async (thing, words) => {
    const { one } = await show();
    say(one, { thing });
    expect(screen.getByText(words)).not.toHaveClass("opacity-0");
    say(one, { thing, holding: true });
    expect(screen.getByText(words)).toHaveClass("opacity-0");
  });

  it("says when the hand cannot be looked for, or the product cannot be built", async () => {
    const { one } = await show();
    say(one, { tracker: "failed" });
    expect(screen.getByText(/chưa nhận được bàn tay/)).not.toHaveClass("opacity-0");
    say(one, { thing: "failed" });
    expect(screen.getByText(/Mẫu 3D chưa dựng được/)).not.toHaveClass("opacity-0");
  });

  it("asks for a higher hand only while the bag hangs out of the picture", async () => {
    const { one } = await show();
    say(one, { thing: "hang", holding: true, low: true });
    const words = screen.getByText(/Đưa tay lên cao/);
    expect(words).not.toHaveClass("opacity-0");
    // the words stay the same while they fade
    say(one, { thing: "hang", holding: true });
    expect(words).toHaveClass("opacity-0");
    expect(words).toHaveTextContent(/Đưa tay lên cao/);
  });

  it("turns the thing by keys, lets it turn by itself, and takes the hand's size", async () => {
    const { one } = await show();
    say(one, { holding: true });
    await userEvent.keyboard("{ArrowRight}");
    expect(one.spin.push).toHaveBeenCalledWith(expect.closeTo(Math.PI / 12, 5), 0);
    await userEvent.click(screen.getByRole("button", { name: "Tự xoay" }));
    expect(one.spin.auto).toBe(true);
    await userEvent.click(screen.getByRole("radio", { name: "L" }));
    expect(one.size).toBeGreaterThan(1);
  });

  it.each([
    ["its button", () => userEvent.click(screen.getByRole("button", { name: "Đóng" }))],
    ["Escape", () => userEvent.keyboard("{Escape}")],
  ])("is closed by %s, which turns the camera off and gives the focus back", async (_, close) => {
    const { one } = await show();
    say(one, { holding: true });
    await close();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(one.dispose).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Cầm thử" })).toHaveFocus());
  });
});
