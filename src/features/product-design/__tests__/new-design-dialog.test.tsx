import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import {
  NewDesignDialog,
  type DesignableCatalogue,
  type DesignableProduct,
} from "../components/new-design-dialog";
import { designBackend } from "./design-backend";

const env = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: env.push }) }));

beforeEach(async () => {
  env.push.mockReset();
  await designBackend();
});
afterEach(() => vi.restoreAllMocks());

const WAIT = { timeout: 4000 };

/** A variant as the BE lists it: one a design may start on (on the storefront, with a template - Q11). */
const v = (sku: string) => ({ slug: sku.toLowerCase(), sku, name: null });

const products: DesignableProduct[] = [
  { productId: "p-cup", title: "Ly giấy 2 lớp 12oz", variants: [v("CUP-PAPER-12OZ-WHT")] },
  {
    productId: "p-bag",
    title: "Túi giấy kraft quai xoắn",
    variants: [v("BAG-KRAFT-M"), v("BAG-KRAFT-S")],
  },
  { productId: "p-pet", title: "Ly nhựa PET 500ml", variants: [v("CUP-PET-500ML")] },
];

/** From eight printable products on, the dialog offers the search box; fewer are all in view. */
const longList: DesignableProduct[] = [
  ...products,
  ...Array.from({ length: 5 }, (_, i) => ({
    productId: `p-box-${i + 1}`,
    title: `Hộp giấy mẫu ${i + 1}`,
    variants: [v(`BOX-${i + 1}`)],
  })),
];

/** The catalogue answered: its products, no further page. */
const ready = (
  shown: DesignableProduct[] = products,
  more: Extract<DesignableCatalogue, { status: "ready" }>["more"] = null,
  onSearch: (text: string | null) => void = vi.fn(),
): DesignableCatalogue => ({ status: "ready", products: shown, stale: false, more, onSearch });

const open = (catalogue: DesignableCatalogue = ready()) =>
  renderWithProviders(<NewDesignDialog catalogue={catalogue} open onOpenChange={vi.fn()} />);

/** The page around the dialog: it searches by title, the way the catalogue does server-side. */
function SearchingPage({ onSearch }: { onSearch: (text: string | null) => void }) {
  const [open, setOpen] = useState(true);
  const [text, setText] = useState("");
  const shown = longList.filter((p) => p.title.toLowerCase().includes(text.toLowerCase()));
  const search = (next: string | null) => {
    onSearch(next);
    setText(next ?? "");
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Mở lại
      </button>
      <NewDesignDialog catalogue={ready(shown, null, search)} open={open} onOpenChange={setOpen} />
    </>
  );
}

const searchBox = () => screen.getByRole("searchbox", { name: "Tìm sản phẩm" });
/** A variant tile, named "<name> (<SKU>)". */
const variant = (sku: string) => screen.getByRole("radio", { name: new RegExp(`\\(${sku}\\)$`) });
const queryVariant = (sku: string) =>
  screen.queryByRole("radio", { name: new RegExp(`\\(${sku}\\)$`) });

describe("NewDesignDialog", () => {
  it("lists every variant as one grid, and starts on the one picked", async () => {
    open();
    const start = screen.getByRole("button", { name: "Bắt đầu" });
    expect(start).toBeDisabled();
    // The variants of every product, side by side: no product to choose first.
    expect(
      within(screen.getByRole("radiogroup", { name: "Sản phẩm in được" })).getAllByRole("radio"),
    ).toHaveLength(4);

    await userEvent.click(variant("BAG-KRAFT-M"));
    await waitFor(() => expect(start).toBeEnabled());
    await userEvent.click(start);
    expect(env.push).toHaveBeenCalledWith("/design/new?variant=bag-kraft-m");
  });

  it("names a variant after its product when the BE sends no name", () => {
    open();
    expect(variant("BAG-KRAFT-S")).toHaveAccessibleName("Túi giấy kraft quai xoắn (BAG-KRAFT-S)");
  });

  it("carries the project id to the launcher when the dialog is opened from a project", async () => {
    renderWithProviders(
      <NewDesignDialog catalogue={ready()} open onOpenChange={vi.fn()} projectId="p-1" />,
    );
    await userEvent.click(variant("BAG-KRAFT-M"));
    const start = screen.getByRole("button", { name: "Bắt đầu" });
    await waitFor(() => expect(start).toBeEnabled());
    await userEvent.click(start);
    expect(env.push).toHaveBeenCalledWith("/design/new?variant=bag-kraft-m&project=p-1");
  });

  it("asks the catalogue for what the customer types once typing stops, and lists its answer", async () => {
    const onSearch = vi.fn();
    renderWithProviders(<SearchingPage onSearch={onSearch} />);
    // Typed at once, so the assertion below cannot depend on the speed of the machine.
    await userEvent.type(searchBox(), "ly giấy 2", { delay: null });

    await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith("ly giấy 2"), WAIT);
    // Debounced: the text typed on the way there was never asked for.
    expect(onSearch).not.toHaveBeenCalledWith("ly");
    expect(variant("CUP-PAPER-12OZ-WHT")).toBeInTheDocument();
    expect(queryVariant("BAG-KRAFT-M")).not.toBeInTheDocument();
  });

  it("lists what the catalogue answered, without filtering it again", async () => {
    open(ready(longList));
    await userEvent.type(searchBox(), "BAG-KRAFT");

    expect(variant("BAG-KRAFT-M")).toBeInTheDocument();
  });

  it("shows no search box for a short list: a handful of variants is all in view", () => {
    open();

    expect(screen.queryByRole("searchbox", { name: "Tìm sản phẩm" })).not.toBeInTheDocument();
    expect(variant("CUP-PAPER-12OZ-WHT")).toBeInTheDocument();
  });

  it("shows the search box when the catalogue has further pages to look through", () => {
    open(ready(products, { onLoad: vi.fn(), loading: false, error: null }));

    expect(searchBox()).toBeInTheDocument();
  });

  it("chooses the only variant for the customer", async () => {
    open(ready([products[0]!]));

    await waitFor(() => expect(variant("CUP-PAPER-12OZ-WHT")).toBeChecked(), WAIT);
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeEnabled();
    expect(screen.queryByText(/để tiếp tục/)).not.toBeInTheDocument();
  });

  it("says what is missing beside a disabled Bắt đầu, and asks nothing of the BE per variant", async () => {
    const { get } = await designBackend();
    open();
    const start = screen.getByRole("button", { name: "Bắt đầu" });
    expect(start.closest("footer")).toContainElement(screen.getByText("Chọn sản phẩm để tiếp tục"));
    await userEvent.click(variant("BAG-KRAFT-M"));
    expect(start.closest("footer")).toHaveTextContent(
      "Đã chọn Túi giấy kraft quai xoắn BAG-KRAFT-M",
    );
    // The BE lists only variants a design may start on (Q11): no print configuration is read here.
    expect(get).not.toHaveBeenCalledWith(
      expect.stringMatching(/customization$/),
      expect.anything(),
    );
  });

  it("shows no search box while the catalogue loads, so it does not flicker in and out for a short list", () => {
    open({ status: "loading", onSearch: vi.fn() });

    expect(screen.queryByRole("searchbox", { name: "Tìm sản phẩm" })).not.toBeInTheDocument();
  });

  it("says when no variant matches", () => {
    open(ready([]));

    expect(screen.getByText("Không tìm thấy sản phẩm phù hợp.")).toBeInTheDocument();
  });

  it("keeps the chosen variant when a new search leaves it out", async () => {
    renderWithProviders(<SearchingPage onSearch={vi.fn()} />);
    await userEvent.click(variant("BAG-KRAFT-M"));

    await userEvent.type(searchBox(), "ly giấy");
    await waitFor(() => expect(queryVariant("BAG-KRAFT-M")).not.toBeInTheDocument(), WAIT);

    await userEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    expect(env.push).toHaveBeenCalledWith("/design/new?variant=bag-kraft-m");
  });

  it("opens clean after it was closed: no search, no variant (L2)", async () => {
    const onSearch = vi.fn();
    renderWithProviders(<SearchingPage onSearch={onSearch} />);
    await userEvent.type(searchBox(), "kraft");
    await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith("kraft"), WAIT);
    await userEvent.click(variant("BAG-KRAFT-M"));

    await userEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    // Closing drops the search and tells the page to stop reading the catalogue.
    expect(onSearch).toHaveBeenLastCalledWith(null);
    await userEvent.click(screen.getByRole("button", { name: "Mở lại" }));

    expect(await screen.findByRole("dialog", { name: "Thiết kế mới" })).toBeInTheDocument();
    expect(searchBox()).toHaveValue("");
    expect(variant("BAG-KRAFT-M")).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeDisabled();
  });
});

describe("NewDesignDialog: further pages of the catalogue", () => {
  it("offers 'Xem thêm' while the catalogue has more, and loads the next page on click", async () => {
    const onLoad = vi.fn();
    open(ready(products, { onLoad, loading: false, error: null }));

    await userEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it("offers no 'Xem thêm' at the end of the catalogue", () => {
    open(ready(products, null));
    expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
  });

  it("disables 'Xem thêm' while the next page loads", () => {
    open(ready(products, { onLoad: vi.fn(), loading: true, error: null }));
    expect(screen.getByRole("button", { name: "Đang tải thêm…" })).toBeDisabled();
  });

  it("never says 'no match' while further pages are still being read", () => {
    open(ready([], { onLoad: vi.fn(), loading: true, error: null }));

    expect(screen.queryByText("Không tìm thấy sản phẩm phù hợp.")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải danh sách sản phẩm" })).toBeInTheDocument();
  });

  it("says the next page failed, and 'Xem thêm' tries it again", async () => {
    const onLoad = vi.fn();
    open(ready(products, { onLoad, loading: false, error: new ApiError(503, "UNAVAILABLE", "x") }));

    const alert = screen.getByText("Không tải thêm được sản phẩm").closest("div")!;
    expect(
      within(alert).getByText(/Hệ thống đang gặp sự cố. Vui lòng thử lại sau ít phút./),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it("never says 'no match' while a new search loads behind an empty earlier answer", () => {
    open({ status: "ready", products: [], stale: true, more: null, onSearch: vi.fn() });

    expect(screen.queryByText("Không tìm thấy sản phẩm phù hợp.")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải danh sách sản phẩm" })).toBeInTheDocument();
  });

  it("marks the grid busy while it still shows the previous search's variants", () => {
    open({ status: "ready", products, stale: true, more: null, onSearch: vi.fn() });
    expect(screen.getByRole("radiogroup", { name: "Sản phẩm in được" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });
});

describe("NewDesignDialog while the catalogue is not there", () => {
  it("shows the catalogue loading, never 'no match'", () => {
    open({ status: "loading", onSearch: vi.fn() });

    expect(screen.getByRole("status", { name: "Đang tải danh sách sản phẩm" })).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy sản phẩm phù hợp.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeDisabled();
  });

  it("says the catalogue failed, and retries it on request", async () => {
    const onRetry = vi.fn();
    open({
      status: "error",
      error: new ApiError(503, "UNAVAILABLE", "down"),
      onRetry,
      retrying: false,
      onSearch: vi.fn(),
    });

    expect(screen.getByText("Không tải được danh sách sản phẩm")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy sản phẩm phù hợp.")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
