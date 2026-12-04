import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { designBackend } from "@/features/product-design/__tests__/design-backend";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { useState } from "react";

import { NewDesignDialog } from "@/features/product-design/components/new-design-dialog";

import { useDesignableCatalogue } from "../designable-products";

/** The project page's "Thiết kế mới" dialog, fed by the catalogue hook under test. */
function DesignListWithCatalog() {
  const catalogue = useDesignableCatalogue();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Thiết kế mới
      </button>
      <NewDesignDialog catalogue={catalogue} open={open} onOpenChange={setOpen} />
    </>
  );
}

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// The design list answers through the mock adapter's latency, and a search waits for typing to stop.
const WAIT = { timeout: 4000 };

/** The client as the mock adapter serves it, for every call the fake catalogue below does not take. */
const realGet = api.get.bind(api);

let next = 0;
/** A group of GET /catalog/designable-products: a product with the variants a design may start on (Q11). */
const group = (title: string, skus: string[]) => ({
  productId: `00000000-0000-4000-8000-${String((next += 1)).padStart(12, "0")}`,
  productName: title,
  variants: skus.map((sku) => ({
    variantId: `00000000-0000-4000-8000-${String((next += 1)).padStart(12, "0")}`,
    sku,
    slug: sku.toLowerCase(),
  })),
});

/** Three pages; the BE emptied the middle one (none of its products had a variant to design on). */
const PAGES = [
  [
    group("Ly giấy 2 lớp 12oz", ["CUP-PAPER-12OZ-WHT"]),
    group("Ly giấy in logo", ["CUP-CUSTOM-LOGO"]),
  ],
  [],
  [group("Túi giấy kraft quai xoắn", ["BAG-KRAFT-M"])],
];

type CatalogRequest = { q: string | undefined; page: number; signal: AbortSignal | undefined };

type FakeCatalogueOptions = {
  /** The pages (0-based); the three above by default. */
  pages?: ReturnType<typeof group>[][];
  /** A text whose answer never comes, until its request is called off. */
  hang?: string;
  /** A page (0-based) the BE refuses, every time it is asked (400: not retried by itself). */
  failPage?: number;
};

/** GET /catalog/designable-products as the BE answers it: `q` searched in the titles (one page), else `pages`. */
function fakeCatalogue(
  get: Awaited<ReturnType<typeof designBackend>>["get"],
  { pages = PAGES, hang, failPage }: FakeCatalogueOptions = {},
) {
  const requests: CatalogRequest[] = [];
  get.mockImplementation(async (url, config) => {
    if (url !== "/catalog/designable-products") return realGet(url, config);
    const params = (config?.params ?? {}) as { q?: string; page: number };
    const signal = config?.signal as AbortSignal | undefined;
    requests.push({ q: params.q, page: params.page, signal });
    if (hang !== undefined && params.q === hang) {
      return new Promise((_resolve, reject) =>
        signal?.addEventListener("abort", () => reject(new Error("aborted"))),
      );
    }
    if (params.page === failPage) throw new ApiError(400, "VALIDATION_FAILED", "x");
    const found = params.q
      ? [
          pages
            .flat()
            .filter((row) => row.productName.toLowerCase().includes(params.q!.toLowerCase())),
        ]
      : pages;
    const items = found[params.page] ?? [];
    return {
      data: {
        items,
        page: params.page,
        size: 50,
        totalElements: found.flat().length,
        totalPages: found.length,
        hasNext: params.page + 1 < found.length,
        hasPrevious: params.page > 0,
      },
    };
  });
  return requests;
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/** Opens "Thiết kế mới" on the list page and answers its product list. */
async function openDialog() {
  await userEvent.click(await screen.findByRole("button", { name: /Thiết kế mới/ }, WAIT));
  const dialog = await screen.findByRole("dialog", { name: "Thiết kế mới" });
  await within(dialog).findByRole("radiogroup", { name: "Sản phẩm in được" }, WAIT);
  return dialog;
}
/** A product's variant tiles are named "<product> (<SKU>)" when the BE sends no variant name. */
const tile = (title: string) => (name: string) => name.startsWith(`${title} (`);
const product = (title: string) => screen.queryAllByRole("radio", { name: tile(title) })[0] ?? null;

describe("useDesignableCatalogue", () => {
  it("reads nothing of the catalogue until 'Thiết kế mới' opens, and stops when it closes", async () => {
    const { get } = await designBackend();
    const requests = fakeCatalogue(get);
    renderWithProviders(<DesignListWithCatalog />);
    await screen.findByRole("button", { name: "Thiết kế mới" }, WAIT);
    expect(requests).toEqual([]);

    const dialog = await openDialog();
    expect(requests.map((r) => r.page)).toEqual([0]);

    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Closed, the query is off: "Xem thêm" pages are not read on, nothing is re-read.
    expect(requests.map((r) => r.page)).toEqual([0]);
  });

  it("shows the products as the BE groups them, nothing filtered on the page (Q11)", async () => {
    const { get } = await designBackend();
    fakeCatalogue(get);
    renderWithProviders(<DesignListWithCatalog />);
    await openDialog();

    expect(
      await screen
        .findAllByRole("radio", { name: tile("Ly giấy 2 lớp 12oz") }, WAIT)
        .then((all) => all[0]),
    ).toBeInTheDocument();
    expect(product("Ly giấy in logo")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith("/catalog/products", expect.anything());
  });

  it("shows the group's variants as tiles", async () => {
    const { get } = await designBackend();
    fakeCatalogue(get);
    renderWithProviders(<DesignListWithCatalog />);
    await openDialog();

    expect(
      await screen.findByRole("radio", { name: "Ly giấy 2 lớp 12oz (CUP-PAPER-12OZ-WHT)" }, WAIT),
    ).toBeInTheDocument();
  });

  it("'Xem thêm' reads the next pages until one holds a printable product, then stops at the end", async () => {
    const { get } = await designBackend();
    const requests = fakeCatalogue(get);
    renderWithProviders(<DesignListWithCatalog />);
    await openDialog();

    await userEvent.click(await screen.findByRole("button", { name: "Xem thêm" }, WAIT));

    expect(
      await screen
        .findAllByRole("radio", { name: tile("Túi giấy kraft quai xoắn") }, WAIT)
        .then((all) => all[0]),
    ).toBeInTheDocument();
    expect(requests.map((r) => r.page)).toEqual([0, 1, 2]);
    // Appended: the first page's products are still there; the catalogue has no more.
    expect(product("Ly giấy 2 lớp 12oz")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
  });

  it("searches the catalogue for the typed text once typing stops, and shows its answer", async () => {
    const { get } = await designBackend();
    const requests = fakeCatalogue(get);
    renderWithProviders(<DesignListWithCatalog />);
    const dialog = await openDialog();

    // Typed at once, so the assertion below cannot depend on the speed of the machine.
    await userEvent.type(within(dialog).getByRole("searchbox", { name: "Tìm sản phẩm" }), "túi", {
      delay: null,
    });

    expect(
      await screen
        .findAllByRole("radio", { name: tile("Túi giấy kraft quai xoắn") }, WAIT)
        .then((all) => all[0]),
    ).toBeInTheDocument();
    await waitFor(() => expect(product("Ly giấy 2 lớp 12oz")).not.toBeInTheDocument(), WAIT);
    // One request for the settled text, none for what was typed on the way to it.
    expect(requests.filter((r) => r.q !== undefined).map((r) => r.q)).toEqual(["túi"]);
  });

  it("calls off the read of a text the customer has typed past", async () => {
    const { get } = await designBackend();
    const requests = fakeCatalogue(get, { hang: "ly" });
    renderWithProviders(<DesignListWithCatalog />);
    const dialog = await openDialog();
    const box = within(dialog).getByRole("searchbox", { name: "Tìm sản phẩm" });

    await userEvent.type(box, "ly");
    await waitFor(() => expect(requests.some((r) => r.q === "ly")).toBe(true), WAIT);
    await userEvent.type(box, " giấy 2");

    await waitFor(() => expect(requests.some((r) => r.q === "ly giấy 2")).toBe(true), WAIT);
    expect(requests.find((r) => r.q === "ly")?.signal?.aborted).toBe(true);
    expect(
      await screen
        .findAllByRole("radio", { name: tile("Ly giấy 2 lớp 12oz") }, WAIT)
        .then((all) => all[0]),
    ).toBeInTheDocument();
  });

  describe("reading on to a page with a printable product stops", () => {
    /** Long enough for a request loop to show itself: the fake answers at once. */
    const settleDown = () => new Promise((resolve) => setTimeout(resolve, 300));

    it("when the next page fails: once, until the customer asks again with 'Xem thêm'", async () => {
      const { get } = await designBackend();
      const requests = fakeCatalogue(get, { failPage: 2 });
      renderWithProviders(<DesignListWithCatalog />);
      await openDialog();

      await userEvent.click(await screen.findByRole("button", { name: "Xem thêm" }, WAIT));
      expect(
        await screen.findByText("Không tải thêm được sản phẩm", undefined, WAIT),
      ).toBeVisible();
      await settleDown();
      // Page 1 holds nothing printable, so page 2 was read on to; its failure is not read again.
      expect(requests.map((r) => r.page)).toEqual([0, 1, 2]);

      await userEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
      await waitFor(() => expect(requests.map((r) => r.page)).toEqual([0, 1, 2, 2]), WAIT);
      await settleDown();
      expect(requests).toHaveLength(4);
    });

    it("at the end of a catalogue with no printable product: 'no match', and nothing more is read", async () => {
      const { get } = await designBackend();
      const requests = fakeCatalogue(get, { pages: [[], [], []] });
      renderWithProviders(<DesignListWithCatalog />);
      await openDialog();

      expect(
        await screen.findByText("Không tìm thấy sản phẩm phù hợp.", undefined, WAIT),
      ).toBeVisible();
      expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
      await settleDown();
      expect(requests.map((r) => r.page)).toEqual([0, 1, 2]);
    });
  });
});
