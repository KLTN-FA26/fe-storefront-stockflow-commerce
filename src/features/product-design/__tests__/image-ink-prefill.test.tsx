import { act, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registerMockRoute } from "@/lib/api/mock-adapter";
import type { DesignMockStore } from "@/lib/api/mock-fixtures/design-store";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { removeSelection } from "../components/studio/element-actions";
import type { StudioServices } from "../components/studio/studio-context";
import { emptyDocument, type ImageElement } from "../engine";
import { cup12oz, pngBytes } from "../engine/__tests__/fixtures";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// Studio prefill of inks: once an image is placed, the studio reads the BE's colour reading of it
// (`GET …/assets/{assetId}/analysis`) and fills in its tone and inks - a suggestion the customer may change.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 15_000 });

const ANALYSIS = "/designs/:id/assets/:assetId/analysis";
const reading = (tone: string, colours: string[]) => ({
  format: "PNG",
  outcome: "ANALYSED",
  reason: "NONE",
  colourCount: colours.length,
  dominantColours: colours,
  tone,
  nearWhite: false,
});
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

describe("studio prefill of an image's inks", () => {
  it("a flat 2-colour logo → 'Màu đặc', both inks ticked and listed; the image's options say what was read", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", ["#C2ABBD", "#6B4272"])));
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);

    await waitFor(() =>
      expect(imageOf(services)).toMatchObject({ tone: "flat", inks: ["#C2ABBD", "#6B4272"] }),
    );
    expect(inkList(services)).toEqual(["#C2ABBD", "#6B4272"]);
    await user.click(screen.getByRole("button", { name: "Cách in ảnh" }));
    expect(await screen.findByText("Hệ thống nhận ra: màu đặc · 2 màu")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Màu đặc (logo, hình phẳng)" })).toBeChecked();
  });

  it("a tone the customer sets before the reading comes back is not overwritten", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    registerMockRoute("GET", ANALYSIS, async () => {
      await held;
      return answer(reading("FLAT", ["#C2ABBD", "#6B4272"]));
    });
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);
    const id = imageOf(services)!.id;
    act(() =>
      services.current!.editor.apply((doc) => ({
        ...doc,
        surfaces: {
          ...doc.surfaces,
          BODY: {
            ...doc.surfaces.BODY!,
            elements: doc.surfaces.BODY!.elements.map((el) =>
              el.id === id && el.type === "image"
                ? { ...el, tone: "unsure" as const, inks: [] }
                : el,
            ),
          },
        },
      })),
    );
    await act(async () => release());

    await waitFor(() => expect(imageOf(services)?.tone).toBe("unsure"));
    expect(imageOf(services)?.inks).toEqual([]);
    expect(inkList(services)).toEqual([]);
  });

  it("a reading that fails leaves the image placed and says nothing", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => ({
      status: 500,
      data: { success: false, error: { code: "INTERNAL_ERROR", message: "boom" } },
      headers: {},
    }));
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);

    expect(imageOf(services)).toBeDefined();
    expect(imageOf(services)?.tone).toBeUndefined();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a photo on screen printing → 'Ảnh chụp, chuyển màu' and the warning that this method does not print it", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () =>
      answer(reading("CONTINUOUS", ["#C2ABBD", "#6B4272", "#D5C3D2", "#5C4553"])),
    );
    const services = await openStudio(await cupDraft(store));

    await uploadLogo(user);

    await waitFor(() => expect(imageOf(services)).toMatchObject({ tone: "continuous", inks: [] }));
    await user.click(screen.getByRole("button", { name: "Cách in ảnh" }));
    expect(await screen.findByText("Hệ thống nhận ra: ảnh chụp / chuyển màu")).toBeInTheDocument();
    expect(screen.getByText(/Cách in này không in ảnh chuyển màu/)).toBeInTheDocument();
  });
});

describe("the inks of a removed image, and an image back by redo", () => {
  it("removing the prefilled logo drops its inks; undo brings logo, ticks and inks back", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", ["#C2ABBD", "#6B4272"])));
    const services = await openStudio(await cupDraft(store));
    await uploadLogo(user);
    await waitFor(() => expect(inkList(services)).toEqual(["#C2ABBD", "#6B4272"]));

    // What Delete on the stage does: remove the selection (the logo is selected once placed).
    act(() => {
      removeSelection(services.current!);
    });
    expect(imageOf(services)).toBeUndefined();
    expect(inkList(services)).toEqual([]);

    act(() => services.current!.editor.undo());
    expect(imageOf(services)).toMatchObject({ tone: "flat", inks: ["#C2ABBD", "#6B4272"] });
    expect(inkList(services)).toEqual(["#C2ABBD", "#6B4272"]);
  });

  it("undoing the prefill leaves it undone (not filled again); redo brings it back", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    registerMockRoute("GET", ANALYSIS, () => answer(reading("FLAT", ["#C2ABBD", "#6B4272"])));
    const services = await openStudio(await cupDraft(store));
    await uploadLogo(user);
    await waitFor(() => expect(imageOf(services)?.tone).toBe("flat"));

    act(() => services.current!.editor.undo());
    // Give a re-fill every chance to run (it would be queued as a microtask after the store changed).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(imageOf(services)).toBeDefined();
    expect(imageOf(services)?.tone).toBeUndefined();
    expect(services.current!.editor.store.getState().canRedo).toBe(true);

    act(() => services.current!.editor.redo());
    expect(imageOf(services)).toMatchObject({ tone: "flat", inks: ["#C2ABBD", "#6B4272"] });
  });

  it("an image undone before its reading came back and redone after is still prefilled", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    registerMockRoute("GET", ANALYSIS, async () => {
      await held;
      return answer(reading("FLAT", ["#C2ABBD", "#6B4272"]));
    });
    const services = await openStudio(await cupDraft(store));
    await uploadLogo(user);

    act(() => services.current!.editor.undo());
    expect(imageOf(services)).toBeUndefined();
    // The reading comes back (the mock answers after ~220 ms) while the image is undone: nothing to fill in yet.
    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 1500));
    });
    expect(imageOf(services)).toBeUndefined();
    act(() => services.current!.editor.redo());

    await waitFor(
      () => expect(imageOf(services)).toMatchObject({ tone: "flat", inks: ["#C2ABBD", "#6B4272"] }),
      { timeout: 4000 },
    );
  });
});
