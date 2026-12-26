import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders, signIn, signOut } from "@/test/render";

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
  return openStudio(await draftIn(store, STUDIO_PRODUCTS.bag));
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
