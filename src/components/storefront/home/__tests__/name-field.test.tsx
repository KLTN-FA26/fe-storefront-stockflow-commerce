import { readFileSync } from "node:fs";
import { join } from "node:path";

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { CUP_INKS } from "../../cup-print";
import { INKS, SEASON, SEASONAL } from "../cup-demo-artwork";
import { NameHeadline } from "../hero-controls";
import { ShopNameProvider, useShopName } from "../shop-name";
import { tryPrint } from "../tried-print";

function Printed() {
  return <output>{useShopName().printedName}</output>;
}

const show = () => {
  render(
    <ShopNameProvider>
      <NameHeadline />
      <Printed />
    </ShopNameProvider>,
  );
  return screen.getByRole<HTMLInputElement>("textbox");
};
const printed = () => screen.getByRole("status").textContent;

beforeEach(() => tryPrint({ name: "StockFlow", ink: "Đỏ mận" }));

beforeAll(() => {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: () => Promise.resolve([]), ready: Promise.resolve() },
  });
});

describe("the name in the headline", () => {
  it("is selected whole by a click, so typing replaces it", async () => {
    const field = show();
    fireEvent.mouseDown(field);
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, "StockFlow".length]);
    await userEvent.keyboard("An");
    expect(printed()).toBe("An");
  });

  it("is StockFlow again when left empty and after Escape", async () => {
    const field = show();
    await userEvent.tab();
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard("{Backspace}");
    expect(field.value).toBe("");
    await userEvent.tab();
    expect(field.value).toBe("StockFlow");
    field.focus();
    await userEvent.keyboard("An{Escape}");
    expect(field.value).toBe("StockFlow");
  });

  it("is focused by its hint too", async () => {
    const field = show();
    await userEvent.click(screen.getByText("Nhập tên thương hiệu"));
    expect(document.activeElement).toBe(field);
  });

  it("is kept for the other pages of this tab", async () => {
    show();
    await userEvent.tab();
    await userEvent.keyboard("An");
    expect(sessionStorage.getItem("stockflow.tried-print")).toBe('{"name":"An","ink":"Đỏ mận"}');
  });

  // The words that are read share the field's box: they once lay over it and took every press.
  it("has nothing over the field", () => {
    const css = readFileSync(join(__dirname, "../hero.module.css"), "utf8");
    const rule = (selector: string) =>
      css.slice(css.indexOf(`\n${selector} {`)).split("}")[0] ?? "";
    expect(rule(".nameRead")).toMatch(/pointer-events: none/);
    expect(rule(".name input")).toMatch(/position: relative/);
    expect(rule(".name input")).toMatch(/z-index: 1/);
  });
});

describe("the inks on offer", () => {
  it("open with the season's and keep the four of every day", () => {
    expect(INKS.slice(0, SEASONAL)).toEqual(SEASON === "thuong" ? [] : CUP_INKS[SEASON]);
    expect(INKS.slice(SEASONAL)).toEqual(CUP_INKS.thuong);
  });
});
