import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { listSamples } from "../api-samples";
import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import { textEl } from "../engine/__tests__/fixtures";
import { isBlank } from "../samples/same-design";
import {
  cupWithText,
  designBackend,
  draftIn,
  STUDIO_PRODUCTS,
  submitElsewhere,
} from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// The samples come over the network, which some tests take away.
vi.mock(import("../api-samples"), async (original) => {
  const real = await original();
  return { ...real, listSamples: vi.fn(real.listSamples) };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

// Each test renders the whole studio and drives it with userEvent: over 5 s in a loaded full run.
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  signIn();
  window.localStorage.clear();
  // jsdom has no canvas: `getContext` logs "not implemented" before answering null.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(listSamples).mockReset();
  vi.unstubAllGlobals();
  signOut();
});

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
  return seen.current!.editor;
}
async function openBlank() {
  const { store } = await designBackend();
  const editor = await openStudio(await draftIn(store, STUDIO_PRODUCTS.bag));
  await waitFor(() => expect(within(steps()[0]!).queryAllByRole("button").length).toBe(4));
  return editor;
}

const guide = () => screen.queryByRole("region", { name: "Thiết kế trong 3 bước" });
const steps = () =>
  within(guide()!)
    .getAllByRole("listitem")
    .filter((item) => item.parentElement?.tagName === "OL");

describe("the guide on an empty sheet", () => {
  it("says the three steps and offers three samples to begin with", async () => {
    await openBlank();
    expect(steps().map((step) => step.textContent)).toEqual([
      expect.stringContaining("Chọn một mẫu"),
      "2Gõ tên quán, thêm logo",
      "3Xoay xem 3D, rồi gửi duyệt",
    ]);
    expect(within(steps()[0]!).getAllByRole("listitem")).toHaveLength(3);
  });

  it("puts the pressed sample on the design and asks for the name next", async () => {
    const user = userEvent.setup();
    const editor = await openBlank();
    const [first] = within(steps()[0]!).getAllByRole("listitem");
    await user.click(within(first!).getByRole("button"));

    expect(guide()).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tên quán" })).toHaveFocus();
    await waitFor(() => expect(isBlank(editor.store.getState().document)).toBe(false));
    await user.keyboard("Phin");
    expect(JSON.stringify(editor.store.getState().document.surfaces).toLowerCase()).toContain(
      "phin",
    );
    // Going all the way back, the customer is offered the panel they have open, not the guide over the sheet.
    act(() => {
      editor.undo();
      editor.undo();
    });
    expect(isBlank(editor.store.getState().document)).toBe(true);
    expect(guide()).not.toBeInTheDocument();
  });

  it("opens all the samples", async () => {
    const user = userEvent.setup();
    await openBlank();
    await user.click(within(guide()!).getByRole("button", { name: "Xem tất cả" }));
    const all = await screen.findByRole("list", { name: "Các mẫu" });
    expect(within(all).getAllByRole("button").length).toBeGreaterThan(3);
  });

  it("goes for good when the customer would rather draw", async () => {
    const user = userEvent.setup();
    await openBlank();
    await user.click(within(guide()!).getByRole("button", { name: "Tự vẽ từ đầu" }));
    expect(guide()).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: /^Khung vẽ/ })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Chữ (T)" }));
    await user.click(screen.getByRole("button", { name: "Chọn (V)" }));
    expect(guide()).not.toBeInTheDocument();
  });

  it("makes room while a tool is in hand, a place is pointed at or something is on the design", async () => {
    const user = userEvent.setup();
    const editor = await openBlank();
    await user.click(screen.getByRole("button", { name: "Chữ (T)" }));
    expect(guide()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chọn (V)" }));
    expect(guide()).toBeInTheDocument();
    act(() => editor.setTarget({ u: 10, v: 60 }));
    expect(guide()).not.toBeInTheDocument();
    act(() => editor.setTarget(null));
    expect(guide()).toBeInTheDocument();
    act(() =>
      editor.apply((doc) => ({
        ...doc,
        surfaces: { FRONT: { background: { kind: "none" }, elements: [textEl("own")] } },
      })),
    );
    expect(guide()).not.toBeInTheDocument();
  });

  it("is not there on a design that is begun, nor on one that is only looked at", async () => {
    const { store } = await designBackend();
    const id = await cupWithText(store);
    await submitElsewhere(store, id);
    await openStudio(id);
    expect(guide()).not.toBeInTheDocument();
  });
});

describe("the guide while the samples are not here", () => {
  const openWithout = async (list: typeof listSamples) => {
    vi.mocked(listSamples).mockImplementation(list);
    const { store } = await designBackend();
    return openStudio(await draftIn(store, STUDIO_PRODUCTS.bag));
  };
  const lost: typeof listSamples = async () => {
    throw new ApiError(404, "NOT_FOUND", "Not there");
  };

  it("lets the customer draw themselves right away", async () => {
    const user = userEvent.setup();
    await openWithout(() => new Promise(() => {}));
    expect(within(steps()[0]!).queryByRole("button", { name: "Đồng hoa" })).not.toBeInTheDocument();
    await user.click(within(guide()!).getByRole("button", { name: "Tự vẽ từ đầu" }));
    expect(guide()).not.toBeInTheDocument();
  });

  it("says that they could not be read, and reads them again when asked", async () => {
    const user = userEvent.setup();
    await openWithout(lost);
    expect(await within(guide()!).findByRole("alert")).toHaveTextContent("Chưa tải được mẫu.");
    await user.click(screen.getByRole("button", { name: "Mẫu (M)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được mẫu.");
    vi.mocked(listSamples).mockReset();
    await user.click(screen.getByRole("button", { name: /Thử lại/ }));
    const all = await screen.findByRole("list", { name: "Các mẫu" });
    expect(within(all).getAllByRole("button").length).toBeGreaterThan(3);
  });
});
