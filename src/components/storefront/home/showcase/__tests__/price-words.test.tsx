import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PrintFacts } from "../../data/print-facts";
import type { Quantity } from "../../data/quantities";
import { shelfProducts } from "../facts";
import { PriceWords } from "../price-words";

const PRODUCTS = shelfProducts(null);
const FACTS: PrintFacts = {
  asOf: "",
  productTypes: [],
  methods: [
    {
      code: "SCREEN",
      name: "In lụa",
      maxColours: 3,
      whiteInk: true,
      minQuantity: 1000,
      leadTimeDays: 5,
      offers: [{ productTypeCode: "CUP_PAPER_WHITE", layout: "ONE_SIDE" }],
    },
  ],
};

/** The products beside it, as buttons, and who keeps the quantity. */
function Place({ facts }: { facts: PrintFacts | null }) {
  const [at, setAt] = useState(0);
  const [quantity, setQuantity] = useState<Quantity>(1000);
  return (
    <>
      {PRODUCTS.map(({ code, name }, index) => (
        <button key={code} onClick={() => setAt(index)}>
          {name}
        </button>
      ))}
      <PriceWords
        product={PRODUCTS[at]!}
        layout="ONE_SIDE"
        facts={facts}
        quantity={quantity}
        onQuantity={setQuantity}
      />
    </>
  );
}

/** The large figure, as it is seen. */
const figure = () => document.querySelector("p[aria-hidden]")?.textContent;
const told = () => document.querySelector("[aria-live]")?.textContent;
const choose = (name: string | RegExp) => userEvent.click(screen.getByRole("radio", { name }));

beforeEach(() => {
  // Less motion: a figure is there at once.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});

describe("what the product in front costs elsewhere", () => {
  it("opens with a thousand of the first size, and says whose price it is not", () => {
    render(<Place facts={FACTS} />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Giá thị trường");
    expect(screen.getByText("Ly giấy 12oz, in 1 màu")).toBeInTheDocument();
    expect(figure()).toBe("từ 1.100 đến 1.400");
    expect(screen.getByText("đồng mỗi cái, chưa phải giá của chúng tôi")).toBeInTheDocument();
    expect(
      screen.getByText(/^Giá do 3 đơn vị khác công bố trên trang của họ, đọc ngày 22\/12\/2026\./),
    ).toHaveTextContent(/Giá của Quý khách do nhân viên kinh doanh báo/);
    expect(
      screen.getByText("Với 1.000 cái in một mặt, nên chọn in lụa, khoảng 5 ngày làm việc."),
    ).toBeVisible();
    expect(told()).toBe("");
  });

  it("goes with the quantity and the size, and tells it", async () => {
    render(<Place facts={FACTS} />);
    const quantities = screen.getByRole("group", { name: "Số lượng" });
    expect(within(quantities).getAllByRole("radio")).toHaveLength(3);
    await choose("5.000 cái");
    expect(figure()).toBe("từ 900 đến 1.100");
    expect(told()).toBe(
      "900 đến 1.100 đồng mỗi cái khi đặt 5.000 cái, chưa phải giá của chúng tôi.",
    );
    await choose("16oz");
    expect(figure()).toBe("từ 900 đến 1.130");
    expect(screen.getByText("Ly giấy 16oz, in 1 màu")).toBeInTheDocument();
    expect(told()).toMatch(/^900 đến 1\.130 đồng/);
  });

  it("counts to the next range, from where it is", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<Place facts={null} />);
    await choose("10.000 cái");
    await waitFor(() => expect(figure()).toBe("từ 800 đến 1.000"));
    // Another product's price is no step from this one's.
    await userEvent.click(screen.getByRole("button", { name: "Túi kraft nâu" }));
    await choose("1.000 cái");
    expect(figure()).toBe("từ 3.900 đến 5.500");
    // The lower end is what that page asks at the least, not what it asks.
    expect(screen.getByText(/3\.900 đồng là giá “từ” của inbacviet\.com\.vn/)).toBeInTheDocument();
  });

  it("goes with the product, and keeps the quantity", async () => {
    render(<Place facts={null} />);
    await choose("10.000 cái");
    await userEvent.click(screen.getByRole("button", { name: "Ly nhựa PP" }));
    expect(figure()).toBe("từ 480 đến 950");
    expect(screen.getByRole("radio", { name: "10.000 cái" })).toBeChecked();
    // The product itself is told of beside it.
    expect(told()).toBe("");
    // What the print configuration does not say is not said.
    expect(screen.queryByText(/nên chọn/)).not.toBeInTheDocument();
  });

  it("says that the cup beside it wears more inks than the price is for", async () => {
    render(<Place facts={null} />);
    expect(screen.getByText(/Ly trong hình in nhiều hơn 1 màu\./)).toBeInTheDocument();
    // The bag's price says nothing of inks, and where there is no price there is nothing to compare.
    await userEvent.click(screen.getByRole("button", { name: "Túi kraft nâu" }));
    expect(screen.queryByText(/Ly trong hình/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ly nhựa PET" }));
    await choose("10.000 cái");
    expect(screen.queryByText(/Ly trong hình/)).not.toBeInTheDocument();
  });

  it("says calmly where no two printers publish the same", async () => {
    render(<Place facts={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Ly nhựa PET" }));
    await choose("10.000 cái");
    expect(figure()).toBe("Chưa đủ dữ liệu");
    expect(told()).toMatch(/^Chưa đủ dữ liệu cho 10\.000 cái/);
    expect(screen.queryByText(/chưa phải giá của chúng tôi/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Túi kraft trắng" }));
    expect(figure()).toBe("Chưa đủ dữ liệu");
    expect(screen.queryByRole("group", { name: "Kích cỡ" })).not.toBeInTheDocument();
  });

  it("is walked through by the keyboard in its order, and opens the whole list", async () => {
    render(<Place facts={FACTS} />);
    screen.getByRole("button", { name: "Túi kraft trắng" }).focus();
    const stops = [];
    for (let stop = 0; stop < 4; stop += 1) {
      await userEvent.tab();
      stops.push(document.activeElement);
    }
    const more = screen.getByRole("button", { name: "Xem cả bảng" });
    expect(stops).toEqual([
      screen.getByRole("radio", { name: "1.000 cái" }),
      screen.getByRole("radio", { name: "12oz" }),
      screen.getByRole("link", { name: "Công nghệ in" }),
      more,
    ]);
    await userEvent.keyboard("{Enter}");
    const list = screen.getByRole("dialog", { name: "Giá thị trường" });
    expect(list).toContainElement(document.activeElement as HTMLElement);
    // All six products are in it, and the price just looked at is marked.
    const heads = list.querySelectorAll("tbody th");
    expect([...heads].map((each) => each.textContent)).toEqual(
      expect.arrayContaining(PRODUCTS.map(({ name }) => name)),
    );
    expect(list.querySelector("[data-here]")).toHaveTextContent("1.100 – 1.400");
    expect(within(list).getAllByRole("row", { name: /Chưa đủ dữ liệu/ }).length).toBe(5);
    expect(within(list).getByRole("link", { name: "hkprint.vn" })).toHaveAttribute(
      "href",
      "https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau",
    );
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });
});
