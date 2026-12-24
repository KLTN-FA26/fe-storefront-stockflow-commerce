import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registerMockRoute } from "@/lib/api/mock-adapter";
import type { DesignMockStore } from "@/lib/api/mock-fixtures/design-store";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { removeSelection } from "../components/studio/element-actions";
import type { StudioServices } from "../components/studio/studio-context";
import { emptyDocument, updateElement, type ImageElement } from "../engine";
import { cup12oz, imageEl, pngBytes } from "../engine/__tests__/fixtures";
import { renderBar } from "./context-bar-harness";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// docs 12 §4.2 step 10, BR-05 (settled 2026-12-24): the studio reads the BE's colour reading of every image placed
// (`GET …/assets/{assetId}/analysis`), writes it into the document and shows it; the customer chooses nothing.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 15_000 });

const ANALYSIS = "/designs/:id/assets/:assetId/analysis";
const reading = (tone: string, colours: string[], extra = {}) => ({
  format: "PNG",
  outcome: "ANALYSED",
  reason: "NONE",
  colourCount: colours.length,
  dominantColours: colours,
  tone,
  nearWhite: false,
  whiteBackground: false,
  ...extra,
});
const failed = {
  status: 500,
  data: { success: false, error: { code: "INTERNAL_ERROR", message: "boom" } },
  headers: {},
};
const answer = (data: unknown) => ({ status: 200, data: { success: true, data }, headers: {} });

beforeEach(() => {
  signIn();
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

/** A 12oz cup draft printed by screen, one side (the launcher's v2 document), its body empty. */
const cupDraft = (studio: DesignMockStore) =>
  draftIn(studio, STUDIO_PRODUCTS.cup, emptyDocument(cup12oz), "Ly thử");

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

const imageOf = (services: { current?: StudioServices }) =>
  services
    .current!.editor.store.getState()
    .document.surfaces.BODY!.elements.find((el): el is ImageElement => el.type === "image");
const inkList = (services: { current?: StudioServices }) =>
  services.current!.editor.store.getState().document.print?.inks.map((ink) => ink.hex);

async function uploadLogo(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Ảnh/Logo (U)" }));
  await user.upload(
    screen.getByLabelText("Kéo thả hoặc chọn ảnh"),
    new File([pngBytes(1536, 1024)], "logo.png", { type: "image/png" }),
  );
  expect(await screen.findByText("Đã thêm ảnh")).toBeInTheDocument();
}

const LOGO = ["#C2ABBD", "#6B4272"];
/** Long enough for a write, if one was coming (it follows the store in a microtask). */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

describe("the colours of an image just placed", () => {
  it("a flat 2-colour logo → its inks written and listed, the bar says so, and nothing to choose", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", LOGO)));
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);

    await waitFor(() => expect(imageOf(services)).toMatchObject({ tone: "flat", inks: LOGO }));
    expect(inkList(services)).toEqual(LOGO);
    expect(await screen.findByText("Ảnh này dùng 2 màu")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cách in ảnh" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Màu đặc/ })).not.toBeInTheDocument();
  });

  it("while it is read the bar says so", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    registerMockRoute("GET", ANALYSIS, async () => {
      await held;
      return answer(reading("UNSURE", LOGO));
    });
    await openStudio(await cupDraft(store));

    await uploadLogo(user);
    expect(await screen.findByText("Đang đọc màu ảnh…")).toBeInTheDocument();
    await act(async () => release());
    expect(await screen.findByText("Ảnh này dùng khoảng 2 màu (ước tính)")).toBeInTheDocument();
  });

  it("a reading that fails leaves the image placed; the bar says the coordinator will look", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => failed);
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);

    expect(await screen.findByText(/Chưa đọc được màu ảnh/)).toBeInTheDocument();
    expect(imageOf(services)?.tone).toBeUndefined();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a photo on screen printing → the bar says this method does not print it", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("CONTINUOUS", [...LOGO, "#D5C3D2"])));
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);

    await waitFor(() => expect(imageOf(services)).toMatchObject({ tone: "continuous", inks: [] }));
    expect(await screen.findByText(/cách in này không in được/)).toBeInTheDocument();
  });
});

describe("the reading and the history", () => {
  it("removing the logo drops its inks; undo brings logo and inks back", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", LOGO)));
    const services = await openStudio(await cupDraft(store));
    await uploadLogo(user);
    await waitFor(() => expect(inkList(services)).toEqual(LOGO));

    // What Delete on the stage does: remove the selection (the logo is selected once placed).
    act(() => {
      removeSelection(services.current!);
    });
    expect(imageOf(services)).toBeUndefined();
    expect(inkList(services)).toEqual([]);

    act(() => services.current!.editor.undo());
    expect(imageOf(services)).toMatchObject({ tone: "flat", inks: LOGO });
    expect(inkList(services)).toEqual(LOGO);
  });

  it("the reading is no undo step: one undo takes the image away, and redo brings it back read", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", LOGO)));
    const services = await openStudio(await cupDraft(store));
    await uploadLogo(user);
    await waitFor(() => expect(imageOf(services)?.tone).toBe("flat"));

    act(() => services.current!.editor.undo());
    await settle();
    expect(imageOf(services)).toBeUndefined();
    expect(services.current!.editor.store.getState().canRedo).toBe(true);

    act(() => services.current!.editor.redo());
    await waitFor(() => expect(imageOf(services)).toMatchObject({ tone: "flat", inks: LOGO }));
  });

  it("undoing back to before the reading came fills it in again and keeps the redo", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    registerMockRoute("GET", ANALYSIS, async () => {
      await held;
      return answer(reading("FLAT", LOGO));
    });
    const services = await openStudio(await cupDraft(store));
    await uploadLogo(user);
    // Moved before the reading came: the step kept holds the image without colours.
    const id = imageOf(services)!.id;
    act(() =>
      services.current!.editor.apply((doc) => updateElement(doc, "BODY", id, { flipX: true })),
    );
    await act(async () => release());
    await waitFor(() => expect(imageOf(services)?.tone).toBe("flat"));

    act(() => services.current!.editor.undo());
    await waitFor(() =>
      expect(imageOf(services)).toMatchObject({ flipX: false, tone: "flat", inks: LOGO }),
    );
    expect(services.current!.editor.store.getState().canRedo).toBe(true);
    act(() => services.current!.editor.redo());
    expect(imageOf(services)?.flipX).toBe(true);
  });
});

describe("a draft of the studio that asked the customer", () => {
  async function oldDraft(store: DesignMockStore) {
    const user = userEvent.setup();
    registerMockRoute("GET", ANALYSIS, () => failed);
    const designId = await cupDraft(store);
    const services = await openStudio(designId);
    await uploadLogo(user);
    const id = imageOf(services)!.id;
    act(() =>
      services.current!.editor.apply((doc) => {
        const ticked = updateElement(doc, "BODY", id, { tone: "flat", inks: ["#1F8A4C"] });
        return { ...ticked, print: { ...ticked.print!, inks: [{ hex: "#1F8A4C" as const }] } };
      }),
    );
    await act(() => services.current!.autosave.flush());
    cleanup();
    return designId;
  }

  it("opened again, says what is in the image, and there is nothing to undo", async () => {
    const { store } = await designBackend();
    const designId = await oldDraft(store);
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", LOGO)));
    const services = await openStudio(designId);

    await waitFor(() => expect(imageOf(services)).toMatchObject({ tone: "flat", inks: LOGO }));
    expect(inkList(services)).toEqual(LOGO);
    expect(services.current!.editor.store.getState().canUndo).toBe(false);
  });

  it("keeps what it had when the image cannot be read", async () => {
    const { store } = await designBackend();
    const services = await openStudio(await oldDraft(store));
    await settle();
    expect(imageOf(services)).toMatchObject({ tone: "flat", inks: ["#1F8A4C"] });
  });
});

describe("a design that can no longer be changed", () => {
  const WITH_WHITE = ["#FFFFFF", ...LOGO];
  const stocked = (tone: "WHITE" | "DARK") => ({
    ...cup12oz,
    stock: { code: "paper", name: "Giấy", tone },
  });

  it.each([
    ["WHITE", "Ảnh này dùng 2 màu"],
    ["DARK", "Ảnh này dùng 3 màu"],
  ] as const)(
    "on a %s stock, says what was read: nothing is written to it",
    async (tone, words) => {
      await designBackend();
      registerMockRoute("GET", ANALYSIS, () =>
        answer(reading("FLAT", WITH_WHITE, { nearWhite: true })),
      );
      const { editor } = renderBar([imageEl("i", { inks: [] })], {
        template: stocked(tone),
        readOnly: true,
        print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] },
      });
      expect((await screen.findAllByText(words)).length).toBeGreaterThan(0);
      expect(editor.store.getState().canUndo).toBe(false);
    },
  );
});
