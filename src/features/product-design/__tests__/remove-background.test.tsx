import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registerMockRoute } from "@/lib/api/mock-adapter";
import { printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { readCutoutImage, type CutoutImage } from "../components/studio/cutout-image";
import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import { emptyDocument, updateElement, type ImageElement, type PixelImage } from "../engine";
import { cup12oz, pngBytes } from "../engine/__tests__/fixtures";
import { REMOVE_BACKGROUND_LABELS as L } from "../remove-background-labels";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// docs 12 BR-29: "Xóa nền ảnh" shows the cut before anything changes, then puts a new image in the old one's place.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
// jsdom decodes and draws no image: the pixels are handed in, and the cut file is a PNG of their size.
const files = vi.hoisted(() => ({ size: 0 }));
vi.mock("../components/studio/cutout-image", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../components/studio/cutout-image")>()),
  readCutoutImage: vi.fn(),
  cutoutFile: async (image: PixelImage, name: string) => {
    const file = new File([pngBytes(image.width, image.height)], `cut of ${name}`, {
      type: "image/png",
    });
    if (files.size) Object.defineProperty(file, "size", { value: files.size });
    return file;
  },
}));
vi.setConfig({ testTimeout: 20_000 });

const WHITE = [255, 255, 255, 255] as const;
const RED = [216, 44, 53, 255] as const;
/** 60 × 40 px: `at` says the pixel at each point. */
function pixels(at: (x: number, y: number) => readonly number[]): CutoutImage {
  const [width, height] = [60, 40];
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(at(i % width, Math.floor(i / width)), i * 4);
  return { full: { data, width, height }, preview: { data, width, height } };
}
const inBox = (x: number, y: number, inset: number) =>
  x >= inset && x < 60 - inset && y >= inset && y < 40 - inset;
const LOGO = pixels((x, y) => (inBox(x, y, 8) ? RED : WHITE));
/** The logo with a white hole in it. */
const RING = pixels((x, y) => (inBox(x, y, 8) && !inBox(x, y, 15) ? RED : WHITE));
/** The logo with a shadow fading to its right. */
const SHADOWED = pixels((x, y) => {
  if (inBox(x, y, 8)) return RED;
  const v = x >= 52 && y >= 8 && y < 32 ? Math.min(255, 175 + (x - 52) * 10) : 255;
  return [v, v, v, 255];
});
const PHOTO = pixels((x, y) => [x * 4, y * 6, 255 - x * 4, 255]);
const CUT = pixels((x, y) => (inBox(x, y, 8) ? RED : [0, 0, 0, 0]));

const read = vi.mocked(readCutoutImage);

beforeEach(() => {
  signIn();
  files.size = 0;
  read.mockReset().mockResolvedValue(LOGO);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("png")),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

const imageOf = (services: { current?: StudioServices }) =>
  services
    .current!.editor.store.getState()
    .document.surfaces.BODY!.elements.find((el): el is ImageElement => el.type === "image");

/** The studio of a kraft cup with an uploaded logo selected, the first image placed read as lying on white. */
async function studioWithLogo(user: UserEvent) {
  const { store } = await designBackend({
    printConfigFor: (slug, sku) => {
      const config = printConfigFor(slug, sku);
      const stock = { code: "kraft", name: "Giấy kraft", tone: "DARK" as const };
      return config ? { ...config, template: { ...config.template, stock } } : config;
    },
  });
  let first: string | undefined;
  registerMockRoute("GET", "/designs/:id/assets/:assetId/analysis", ({ url = "" }) => {
    first ??= url;
    const onWhite = url === first;
    const dominantColours = onWhite ? ["#D82C35", "#FFFFFF"] : ["#D82C35"];
    const data = {
      format: "PNG",
      outcome: "ANALYSED",
      reason: "NONE",
      colourCount: dominantColours.length,
      dominantColours,
      tone: "FLAT",
      nearWhite: false,
      whiteBackground: onWhite,
    };
    return { status: 200, data: { success: true, data }, headers: {} };
  });
  const services: { current?: StudioServices } = {};
  renderWithProviders(
    <DesignStudio
      designId={await draftIn(store, STUDIO_PRODUCTS.cup, emptyDocument(cup12oz), "Ly thử")}
      fonts={TEST_FONTS}
      onServices={(next) => {
        services.current = next;
      }}
    />,
  );
  await screen.findByRole("group", { name: /^Khung vẽ/ }, { timeout: 4000 });
  await user.click(screen.getByRole("button", { name: "Ảnh/Logo (U)" }));
  await user.upload(
    screen.getByLabelText("Kéo thả hoặc chọn ảnh"),
    new File([pngBytes(1536, 1024)], "logo.png", { type: "image/png" }),
  );
  await waitFor(() => expect(imageOf(services)?.tone).toBe("flat"), { timeout: 4000 });
  return services;
}

const openFromBar = async (user: UserEvent) => {
  await user.click(screen.getByRole("button", { name: L.title }));
  return within(await screen.findByRole("dialog", { name: L.title }));
};
const applyIn = async (user: UserEvent, dialog: ReturnType<typeof within>) => {
  await dialog.findByRole("img", { name: L.preview });
  await user.click(dialog.getByRole("button", { name: L.apply }));
};
const closed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), { timeout: 4000 });

describe("applying", () => {
  it("puts the cut image in the old one's place, read afresh; one undo brings the original back", async () => {
    const user = userEvent.setup();
    const services = await studioWithLogo(user);
    const before = imageOf(services)!;

    await applyIn(user, await openFromBar(user));
    await closed();

    const after = imageOf(services)!;
    expect(after.assetId).not.toBe(before.assetId);
    expect(after).toMatchObject({
      id: before.id,
      name: "logo.png",
      placement: before.placement,
      widthMm: before.widthMm,
      heightMm: before.heightMm,
      naturalWidthPx: 60,
      naturalHeightPx: 40,
    });
    await waitFor(() => expect(imageOf(services)?.inks).toEqual(["#D82C35"]), { timeout: 4000 });
    const inks = () =>
      services.current!.editor.store.getState().document.print?.inks.map((ink) => ink.hex);
    expect(inks()).toEqual(["#D82C35"]);

    act(() => services.current!.editor.undo());
    expect(imageOf(services)).toMatchObject({ assetId: before.assetId, inks: before.inks });
    expect(inks()).toEqual(expect.arrayContaining(["#D82C35", "#FFFFFF"]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("the reminder of a white ground opens it too, and goes once the ground is out", async () => {
    const user = userEvent.setup();
    const services = await studioWithLogo(user);
    act(() => services.current!.editor.select(null));
    await user.click(await screen.findByRole("button", { name: /^Kiểm tra: / }));
    const reminder = await screen.findByText(
      /^Ảnh “logo.png” có nền trắng.*Giấy kraft.*xóa nền ảnh/,
    );

    await user.click(within(reminder.closest("li")!).getByRole("button", { name: L.title }));
    await applyIn(user, within(await screen.findByRole("dialog", { name: L.title })));
    await closed();

    await waitFor(
      () => expect(screen.queryByText(/^Ảnh “logo.png” có nền trắng/)).not.toBeInTheDocument(),
      {
        timeout: 4000,
      },
    );
  });

  it("does nothing to the design when closed first, even with the upload under way", async () => {
    const user = userEvent.setup();
    const services = await studioWithLogo(user);
    const before = imageOf(services)!;

    const dialog = await openFromBar(user);
    await applyIn(user, dialog);
    await user.click(dialog.getByRole("button", { name: L.cancel }));
    await closed();
    await act(() => new Promise((resolve) => setTimeout(resolve, 1000)));

    expect(imageOf(services)!.assetId).toBe(before.assetId);
  });

  it("says so when the cut image is over the product's file limit, and stays open", async () => {
    const user = userEvent.setup();
    const services = await studioWithLogo(user);
    const before = imageOf(services)!;
    const limit = services.current!.template.maxFileSizeMb;
    files.size = limit * 1024 * 1024 + 1;

    const dialog = await openFromBar(user);
    await applyIn(user, dialog);

    expect(await dialog.findByText(L.tooLarge(limit))).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: L.apply })).toBeEnabled();
    expect(imageOf(services)!.assetId).toBe(before.assetId);
  });
});

describe("what the dialog offers", () => {
  it("the switch for ground inside the subject, only when there is some", async () => {
    const user = userEvent.setup();
    await studioWithLogo(user);
    const plain = await openFromBar(user);
    await plain.findByRole("img", { name: L.preview });
    expect(plain.queryByRole("switch")).not.toBeInTheDocument();
    await user.click(plain.getByRole("button", { name: L.cancel }));
    await closed();

    read.mockResolvedValue(RING);
    const ring = await openFromBar(user);
    const inside = await ring.findByRole("switch", { name: /Xóa cả nền bên trong hình/ });
    expect(inside).not.toBeChecked();
    await user.click(inside);
    expect(inside).toBeChecked(); // and it stays, though nothing enclosed is left
  });

  it("the shadow out by itself, and a switch to keep it, only when there is one", async () => {
    const user = userEvent.setup();
    await studioWithLogo(user);
    read.mockResolvedValue(SHADOWED);
    const dialog = await openFromBar(user);
    const shadow = await dialog.findByRole("switch", { name: /Xóa cả bóng đổ/ });
    expect(shadow).toBeChecked();
    await user.click(shadow);
    expect(shadow).not.toBeChecked(); // and it stays, to be put back on
  });

  it("no cut while the strength takes the whole subject out", async () => {
    const user = userEvent.setup();
    await studioWithLogo(user);
    const pale = pixels((x, y) => (inBox(x, y, 8) ? [215, 215, 215, 255] : WHITE));
    read.mockResolvedValue(pale);
    const dialog = await openFromBar(user);
    const slider = await dialog.findByRole("slider", { name: L.strength });
    expect(dialog.getByRole("button", { name: L.apply })).toBeEnabled();

    fireEvent.keyDown(slider, { key: "End" });

    expect(await dialog.findByText(L.nothingLeft)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: L.apply })).toBeDisabled();
  });

  it.each([
    ["a photo to the edge", PHOTO, L.noGround],
    ["an image see-through already", CUT, L.transparent],
  ])("no cut for %s, and says why", async (_name, image, words) => {
    const user = userEvent.setup();
    await studioWithLogo(user);
    read.mockResolvedValue(image);
    const dialog = await openFromBar(user);
    expect(await dialog.findByText(words)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: L.apply })).toBeDisabled();
  });

  it("another try when the image could not be read", async () => {
    const user = userEvent.setup();
    await studioWithLogo(user);
    read.mockRejectedValueOnce(new Error("no decode"));
    const dialog = await openFromBar(user);
    expect(await dialog.findByText(L.unreadable)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: L.retry }));
    expect(await dialog.findByRole("img", { name: L.preview })).toBeInTheDocument();
  });

  it("nothing on a locked image", async () => {
    const user = userEvent.setup();
    const services = await studioWithLogo(user);
    const { id } = imageOf(services)!;
    act(() =>
      services.current!.editor.apply((doc) => updateElement(doc, "BODY", id, { locked: true })),
    );
    expect(screen.getByRole("button", { name: L.title })).toBeDisabled();
    await user.click(await screen.findByRole("button", { name: /^Kiểm tra: / }));
    const reminder = await screen.findByText(/^Ảnh “logo.png” có nền trắng/);
    expect(within(reminder.closest("li")!).queryByRole("button", { name: L.title })).toBeNull();
  });
});
