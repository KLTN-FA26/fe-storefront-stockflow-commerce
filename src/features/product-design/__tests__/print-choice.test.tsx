import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { changePrintChoice, createDesign, getDesignDocument } from "../api";
import { NewDesignScreen } from "../components/new-design-screen";
import { orderTermsText, printChoiceText } from "../print-labels";
import { designBackend } from "./design-backend";

// FE-02 §A1-§A3 (SF-2): the print choice on the launcher, on create, and its change.

const WAIT = { timeout: 5000 };
const env = vi.hoisted(() => ({ replace: vi.fn(), search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: env.replace, push: vi.fn() }),
  useSearchParams: () => env.search,
}));
vi.mock("@/providers/app-providers", () => ({
  useIsMock: () => false,
  useIsDesignMock: () => false,
}));

beforeEach(() => {
  env.replace.mockReset();
  env.search = new URLSearchParams();
  window.sessionStorage.clear();
  signIn();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const CUP = "ly-giay-2-lop-12oz";
const CUP_SKU = "CUP-PAPER-12OZ-WHT";
const CUP_PAGE = "cup-paper-12oz-wht";
const OFFSET = {
  ...MOCK_PRINT_OPTIONS[0]!,
  methodCode: "OFFSET",
  methodName: "In offset",
  printLayout: "FULL_WRAP",
  customerNote: "Hợp ảnh nhiều màu",
  minOrderQuantity: 10000,
  leadTimeDays: null,
};
/** The 12 oz cup offering two choices: screen on one side, offset all round. */
const twoChoices = () =>
  designBackend({
    printConfigFor: (slug, sku) => {
      const config = printConfigFor(slug, sku);
      return config && sku === CUP_SKU
        ? { ...config, printOptions: [MOCK_PRINT_OPTIONS[0]!, OFFSET] }
        : config;
    },
  });

describe("print labels", () => {
  it("words the choice and the order terms, leaving out what is not declared", () => {
    expect(printChoiceText("In lụa", "ONE_SIDE")).toBe("In lụa · Một mặt");
    expect(orderTermsText({ minOrderQuantity: 1000, leadTimeDays: 5 })).toBe(
      "Từ 1.000 cái · khoảng 5 ngày",
    );
    expect(orderTermsText({ minOrderQuantity: 10000, leadTimeDays: null })).toBe("Từ 10.000 cái");
    expect(orderTermsText({ minOrderQuantity: null, leadTimeDays: null })).toBeNull();
  });
});

describe("the launcher's print choice", () => {
  it("asks which print method when the variant offers several, and puts the pick on the link", async () => {
    const { post } = await twoChoices();
    renderWithProviders(<NewDesignScreen variant={CUP_PAGE} />);

    expect(
      await screen.findByRole("heading", { name: "Chọn cách in cho thiết kế mới" }, WAIT),
    ).toBeInTheDocument();
    const offset = screen
      .getAllByRole("radio")
      .find((radio) => radio.closest("label")?.textContent?.includes("In offset"));
    const card = offset?.closest("label");
    if (!offset || !card) throw new Error("expected the offset card");
    const facts = within(card);
    expect(facts.getByText("Hợp ảnh nhiều màu")).toBeInTheDocument();
    expect(facts.getByText("6 màu")).toBeInTheDocument();
    expect(facts.getByText("10.000 cái")).toBeInTheDocument();
    // The product unrolled with what this choice prints filled in, said in words for a screen reader.
    expect(
      facts.getByRole("img", { name: /In offset, Quấn quanh thân: Quanh thân/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bắt đầu thiết kế" })).toBeDisabled();
    expect(post).not.toHaveBeenCalledWith("/designs/mine", expect.anything(), expect.anything());

    await userEvent.click(card);
    expect(screen.getByText("Đã chọn In offset · Quấn quanh thân")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bắt đầu thiết kế" }));
    expect(env.replace).toHaveBeenCalledWith(
      `/design/new?variant=${CUP_PAGE}&method=OFFSET&layout=FULL_WRAP`,
    );
  });

  it("creates the draft with the choice the link names", async () => {
    const { post } = await twoChoices();
    env.search = new URLSearchParams({ method: "OFFSET", layout: "FULL_WRAP" });
    renderWithProviders(<NewDesignScreen variant={CUP_PAGE} />);

    await waitFor(() => expect(env.replace).toHaveBeenCalledTimes(1), WAIT);
    expect(post).toHaveBeenCalledWith(
      "/designs/mine",
      expect.objectContaining({ printMethodCode: "OFFSET", printLayout: "FULL_WRAP" }),
      expect.anything(),
    );
    const id = (env.replace.mock.calls[0]?.[0] as string).replace("/design/", "");
    const record = await getDesignDocument(id);
    expect(record.document).toMatchObject({
      schemaVersion: 2,
      print: { methodCode: "OFFSET", layout: "FULL_WRAP", underbase: false, inks: [] },
    });
  });
});

describe("changing the print choice (POST /designs/{id}/print-choice)", () => {
  it("rewrites the print block, keeps the inks, moves the version on", async () => {
    await twoChoices();
    const design = await createDesign({
      variantSlug: CUP_PAGE,
      name: "Ly",
      printChoice: { methodCode: "SCREEN", layout: "ONE_SIDE" },
    });
    const record = await changePrintChoice(design.id, {
      version: design.version,
      methodCode: "OFFSET",
      layout: "FULL_WRAP",
    });
    expect(record.version).toBe(design.version + 1);
    expect(record.document.print).toMatchObject({
      methodCode: "OFFSET",
      layout: "FULL_WRAP",
      inks: [],
    });
  });

  it("refuses a pair the template does not offer, and an old version", async () => {
    await twoChoices();
    const design = await createDesign({ variantSlug: CUP_PAGE, name: "Ly" });
    await expect(
      changePrintChoice(design.id, {
        version: design.version,
        methodCode: "FLEXO",
        layout: "ONE_SIDE",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(
      changePrintChoice(design.id, {
        version: design.version + 5,
        methodCode: "OFFSET",
        layout: "FULL_WRAP",
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
});

void CUP;
