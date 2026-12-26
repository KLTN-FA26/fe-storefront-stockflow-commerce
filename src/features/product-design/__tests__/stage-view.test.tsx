import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_CONFIGS } from "@/lib/api/mock-fixtures/design-print-configs";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import { emptyDocument } from "../engine";
import { cup12oz, textEl } from "../engine/__tests__/fixtures";
import { normalizeInks } from "../engine/document/inks";
import { createCupSurface } from "../engine/surfaces/cup";
import { printFrames } from "../engine/surfaces/print-frames";
import type { CupModel } from "../engine/template/schema";
import type { DesignDocument } from "../engine";

import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// Owner decision 2026-12-21: a cup printed on one side shows its frame only in the editor; "Xem cả vòng ly" shows the
// whole band. What lies outside the frame is counted, and selecting it opens the whole band so it shows. A cup printed on
// two sides shows one frame at a time, a "Mặt trước" / "Mặt sau" tab each.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.setConfig({ testTimeout: 20_000 });

/** The 12oz cup's config: its one option (screen, one side) gets the BE's 60 mm frame for these tests. */
const cupConfig = MOCK_PRINT_CONFIGS[STUDIO_PRODUCTS.cup.sku];
const [screenOneSide] = MOCK_PRINT_OPTIONS;

beforeEach(() => {
  signIn();
  if (cupConfig && screenOneSide) cupConfig.printOptions = [{ ...screenOneSide, frameWidthMm: 60 }];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
});
afterEach(() => {
  if (cupConfig) delete cupConfig.printOptions;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

const OPENED = { timeout: 4000 };

async function openStudio(designId: string): Promise<StudioServices> {
  let seen: StudioServices | undefined;
  renderWithProviders(
    <DesignStudio
      designId={designId}
      fonts={TEST_FONTS}
      onServices={(services) => {
        seen = services;
      }}
    />,
  );
  await screen.findByRole("group", { name: /^(Công cụ|Bảng)$/ }, OPENED);
  return seen!;
}

/** A cup draft on one side with a text at the band's far left, well outside the front frame. */
function cupWithTextAtTheSeam(): DesignDocument {
  const document = emptyDocument(cup12oz);
  document.surfaces.BODY = {
    background: { kind: "none" },
    elements: [
      textEl("aside", {
        content: "Bên hông",
        placement: { u: 15, v: 40, rotationDeg: 0, scale: 1 },
      }),
    ],
  };
  return document;
}

describe("the stage of a cup printed on one side", () => {
  it("shows the frame only, with Xem cả vòng ly to see the whole band and back", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup));

    const whole = screen.getByRole("button", { name: "Xem cả vòng ly" });
    expect(whole).toHaveAttribute("aria-pressed", "false");
    await user.click(whole);
    expect(screen.getByRole("button", { name: "Chỉ ô in" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("counts what lies outside the frame, and selecting it opens the whole band", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup, cupWithTextAtTheSeam()));

    expect(await screen.findByText("1 phần tử nằm ngoài ô in")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lớp" }));
    await user.click(within(screen.getByRole("listbox", { name: "Lớp" })).getByRole("option"));

    expect(screen.getByRole("button", { name: "Chỉ ô in" })).toBeInTheDocument();
    expect(screen.queryByText("1 phần tử nằm ngoài ô in")).not.toBeInTheDocument();
  });

  it("a bag face shows whole: no frame view to switch", async () => {
    await designBackend();
    await openStudio(MOCK_DESIGN_IDS.draft);

    expect(screen.queryByRole("button", { name: "Xem cả vòng ly" })).not.toBeInTheDocument();
  });
});

describe("the stage of a cup printed on two sides", () => {
  beforeEach(() => {
    if (cupConfig && screenOneSide)
      cupConfig.printOptions = [{ ...screenOneSide, printLayout: "TWO_SIDES", frameWidthMm: 60 }];
  });

  /** A cup draft with a text in the middle of the back frame. */
  function cupWithTextOnTheBack(): DesignDocument {
    const [area] = cup12oz.printAreas;
    if (!area) throw new Error("the 12oz cup has a print area");
    const body = createCupSurface(cup12oz.model as CupModel, area);
    const back = printFrames({ printLayout: "TWO_SIDES", frameWidthMm: 60 }, body, "parametric-cup")
      .windows[1];
    if (!back) throw new Error("two sides has two frames");
    const document: DesignDocument = {
      ...emptyDocument(cup12oz),
      schemaVersion: 2,
      print: { methodCode: "SCREEN", layout: "TWO_SIDES", underbase: false, inks: [] },
    };
    document.surfaces.BODY = {
      background: { kind: "none" },
      elements: [
        textEl("back", {
          content: "Sau",
          placement: { u: (back.u0 + back.u1) / 2, v: 40, rotationDeg: 0, scale: 1 },
        }),
      ],
    };
    return normalizeInks(document);
  }

  it("a tab for each side, the front first", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup));

    const front = await screen.findByRole("radio", { name: "Mặt trước" });
    const back = screen.getByRole("radio", { name: "Mặt sau" });
    expect(front).toBeChecked();

    await user.click(back);
    expect(back).toBeChecked();
    expect(front).not.toBeChecked();

    // A press on the pressed tab keeps the side.
    await user.click(back);
    expect(back).toBeChecked();
  });

  it("the side turned to takes what is added next, not the place pointed at on the other", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    const { editor } = await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup));
    act(() => {
      editor.setTool("text");
      editor.setTarget({ u: 60, v: 40 });
    });
    await user.click(await screen.findByRole("radio", { name: "Mặt sau" }));
    expect(editor.store.getState()).toMatchObject({ target: null, tool: "text", frameSide: 1 });
  });

  it("selecting what lies on the back turns to the back, and it is not counted as outside", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    await openStudio(await draftIn(store, STUDIO_PRODUCTS.cup, cupWithTextOnTheBack()));

    expect(await screen.findByRole("radio", { name: "Mặt trước" })).toBeChecked();
    expect(screen.queryByText(/nằm ngoài ô in/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lớp" }));
    await user.click(within(screen.getByRole("listbox", { name: "Lớp" })).getByRole("option"));

    expect(screen.getByRole("radio", { name: "Mặt sau" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Xem cả vòng ly" })).toBeInTheDocument();
  });
});
