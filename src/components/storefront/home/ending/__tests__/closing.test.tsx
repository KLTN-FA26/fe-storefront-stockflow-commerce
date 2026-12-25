import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { INKS, SEASONAL } from "../../cup-demo-artwork";
import { shortened } from "../../name-input";
import { ShopNameProvider, useShopName } from "../../shop-name";
import { tryPrint } from "../../tried-print";
import { Closing } from "../closing";
import { chosenWords, closingFor } from "../closing-words";
import { Hills } from "../hills";

let signedIn: boolean | undefined;
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => signedIn }));

/** The rest of the page: whatever wears the visitor's name. */
const Cup = () => <output>{useShopName().printedName}</output>;

const show = async () => {
  // The provider waits for the lettering's face before anything is printed.
  await act(async () => {
    render(
      <ShopNameProvider>
        <Cup />
        <Hills />
        <Closing />
      </ShopNameProvider>,
    );
  });
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Nhập tên thương hiệu" });
};

beforeAll(() => {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: () => Promise.resolve([]), ready: Promise.resolve() },
  });
  // The width of a line is then reckoned, as it is on the server.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
beforeEach(() => {
  signedIn = false;
  tryPrint({ name: "StockFlow", ink: INKS[0]!.name });
});

describe("the name at the foot of the page", () => {
  it("is the page's one name: typed here, everything follows", async () => {
    const field = await show();
    expect(screen.getByText("STOCKFLOW")).toBeInTheDocument();
    await userEvent.click(field);
    await userEvent.keyboard("Tiệm Ộ");
    expect(screen.getByRole("status")).toHaveTextContent("Tiệm Ộ");
    expect(screen.getByText("TIỆM Ộ")).toBeInTheDocument();
  });

  it("is the default name again when left empty and after Escape", async () => {
    const field = await show();
    await userEvent.click(field);
    await userEvent.keyboard("{Backspace}");
    expect(field).toHaveValue("");
    await userEvent.tab();
    expect(field).toHaveValue("StockFlow");
    await userEvent.click(field);
    await userEvent.keyboard("An{Escape}");
    expect(field).toHaveValue("StockFlow");
    expect(field).not.toHaveFocus();
  });

  it("holds what fits on the cup, and says so near the end", async () => {
    expect(shortened("Tiệm Cà Phê Mộc Miên Quận Nhất", "")).toBe("Tiệm Cà Phê Mộc Miên");
    expect(shortened("A".repeat(30), "")).toBe("A".repeat(24));
    const field = await show();
    await userEvent.click(field);
    await userEvent.keyboard("A".repeat(20));
    expect(screen.queryByText("Tối đa 24 ký tự")).not.toBeInTheDocument();
    await userEvent.keyboard("A".repeat(9));
    expect(field).toHaveValue("A".repeat(24));
    expect(screen.getByText("Tối đa 24 ký tự")).toBeInTheDocument();
  });
});

describe("what was chosen on the way down", () => {
  it("is said as far as it is known", () => {
    expect(chosenWords({ ink: "Đỏ mận" })).toBe("Đang in bằng mực đỏ mận.");
    expect(
      chosenWords({
        product: "CUP_PAPER_WHITE",
        layout: "FULL_WRAP",
        quantity: 5000,
        ink: "Đỏ mận",
      }),
    ).toBe("Ly giấy trắng, in quấn quanh thân, 5.000 cái, mực đỏ mận.");
    expect(chosenWords({ product: "GONE", quantity: null, ink: "Xanh thông" })).toBe(
      "Đang in bằng mực xanh thông.",
    );
  });

  it("follows the ink picked in the opening, and so does the light over the hills", async () => {
    await show();
    const lamp = () => document.querySelector("svg > :last-child")?.tagName;
    expect(lamp()).toBe("path");
    act(() => tryPrint({ ink: INKS[SEASONAL]!.name }));
    expect(screen.getByRole("textbox")).toHaveAccessibleDescription(
      `Đang in bằng mực ${INKS[SEASONAL]!.name.toLocaleLowerCase("vi")}.`,
    );
    expect(lamp()).toBe("circle");
  });
});

describe("what the page offers at its end", () => {
  it("opens an account for a visitor", async () => {
    await show();
    const { title, primary, secondary } = closingFor(false);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(title);
    expect(screen.getByRole("link", { name: primary.label })).toHaveAttribute("href", primary.href);
    expect(screen.getByRole("link", { name: secondary!.label })).toHaveAttribute(
      "href",
      secondary!.href,
    );
  });

  it("opens the projects for a customer", async () => {
    signedIn = true;
    await show();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Mở dự án thiết kế" })).toHaveAttribute(
      "href",
      closingFor(true).primary.href,
    );
  });
});
