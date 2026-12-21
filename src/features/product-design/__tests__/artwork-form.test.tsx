import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import { createSurfaces, emptyDocument, type DesignDocument } from "../engine";
import { bendOnSurface } from "../components/studio/image-actions";
import { bagM, cup12oz, textEl } from "../engine/__tests__/fixtures";
import { artworkFormOf, type PrintOption } from "../print-option-schema";
import { STUDIO_RECT_NOTE } from "../print-labels";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// The artwork form of a tapered cup follows the chosen print method (`taperedCupArtwork`, BE `PrintArtwork`, owner
// decision N1): screen printing on the formed cup draws the wall as a rectangle, offset on the flat sheet as its sector.

const options = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@/lib/api/mock-fixtures/design-print-options", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("@/lib/api/mock-fixtures/design-print-options")>();
  const [screen] = real.MOCK_PRINT_OPTIONS;
  options.list = [
    { ...screen, taperedCupArtwork: "RECT_MEDIAN" },
    {
      ...screen,
      methodCode: "OFFSET",
      methodName: "In offset",
      inkMode: "PROCESS_SPOT",
      toneMode: "PHOTO",
      taperedCupArtwork: "FLAT_DEVELOPED",
    },
  ];
  return {
    ...real,
    MOCK_PRINT_OPTIONS: options.list,
    printOptionsOf: (config: { printOptions?: readonly unknown[] }) =>
      config.printOptions ?? options.list,
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 15_000 });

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

describe("artworkFormOf", () => {
  const screenOption = { taperedCupArtwork: "RECT_MEDIAN" } as PrintOption;
  it("RECT_MEDIAN when the option says so; FLAT_DEVELOPED otherwise, or with no option", () => {
    expect(artworkFormOf(screenOption)).toBe("RECT_MEDIAN");
    expect(artworkFormOf({ taperedCupArtwork: "FLAT_DEVELOPED" } as PrintOption)).toBe(
      "FLAT_DEVELOPED",
    );
    expect(artworkFormOf({ taperedCupArtwork: "WEIRD" } as PrintOption)).toBe("FLAT_DEVELOPED");
    expect(artworkFormOf(undefined)).toBe("FLAT_DEVELOPED");
  });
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
  return seen;
}

const body = (services: { current?: StudioServices }) => services.current!.surfaces.byCode.BODY!;
const textOf = (services: { current?: StudioServices }) =>
  services.current!.editor.store.getState().document.surfaces.BODY!.elements[0]!;

describe("studio — the cup body is drawn in the chosen method's artwork form", () => {
  it("screen printing (RECT_MEDIAN) draws a rect; switching to offset draws the sector, elements keep u and v", async () => {
    const { store } = await designBackend();
    const document: DesignDocument = {
      ...emptyDocument(cup12oz),
      surfaces: {
        BODY: {
          background: { kind: "none" },
          elements: [textEl("t", { placement: { u: 120, v: 40, rotationDeg: 0, scale: 1 } })],
        },
      },
    };
    const services = await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup, document));

    expect(body(services).kind).toBe("rect");
    act(() =>
      services.current!.editor.apply((doc) => ({
        ...doc,
        print: { ...doc.print!, methodCode: "OFFSET" },
      })),
    );
    expect(body(services).kind).toBe("sector");
    expect(textOf(services).placement).toMatchObject({ u: 120, v: 40 });
  });
});

describe("the RECT_MEDIAN wall is straight: measured as drawn, no forced bend", () => {
  it("a new element bends only on the sector; the rect wall and a bag face keep it rigid", () => {
    expect(bendOnSurface(createSurfaces(cup12oz).byCode.BODY!)).toEqual({ wrap: true });
    expect(bendOnSurface(createSurfaces(cup12oz, "RECT_MEDIAN").byCode.BODY!)).toEqual({});
    expect(bendOnSurface(createSurfaces(bagM, "RECT_MEDIAN").byCode.FRONT!)).toEqual({});
  });

  it("opening a screen printed cup leaves its text as it was (no bend turned on, no undo step) and says how sizes read", async () => {
    const { store } = await designBackend();
    const document: DesignDocument = {
      ...emptyDocument(cup12oz),
      surfaces: {
        BODY: {
          background: { kind: "none" },
          elements: [textEl("t", { placement: { u: 120, v: 40, rotationDeg: 0, scale: 1 } })],
        },
      },
    };
    const services = await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup, document));

    expect(textOf(services)).not.toHaveProperty("wrap", true);
    expect(services.current!.editor.store.getState().canUndo).toBe(false);
    expect(screen.getByText(STUDIO_RECT_NOTE(18, 17))).toBeInTheDocument();

    act(() =>
      services.current!.editor.apply((doc) => ({
        ...doc,
        print: { ...doc.print!, methodCode: "OFFSET" },
      })),
    );
    expect(screen.queryByText(STUDIO_RECT_NOTE(18, 17))).toBeNull();
  });
});
