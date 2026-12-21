import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_CONFIGS } from "@/lib/api/mock-fixtures/design-print-configs";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { emptyDocument } from "../engine";
import { cup12oz, textEl } from "../engine/__tests__/fixtures";
import type { DesignDocument } from "../engine";

import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// Owner decision 2026-12-21: a cup printed on one side shows its frame only in the editor; "Xem cả vòng ly" shows the
// whole band. What lies outside the frame is counted, and selecting it opens the whole band so it shows.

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

async function openStudio(designId: string) {
  renderWithProviders(<DesignStudio designId={designId} fonts={TEST_FONTS} />);
  await screen.findByRole("group", { name: /^(Công cụ|Bảng)$/ }, OPENED);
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
