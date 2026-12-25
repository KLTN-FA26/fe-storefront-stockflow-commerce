import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MATERIALS, STOCK_GROUNDS } from "@/content/pages/materials";

import { inkCalled, INKS } from "../../../home/cup-demo-artwork";
import { forget } from "../../../home/tried-print";
import { MaterialsPage } from "../../materials-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/chat-lieu" }));

const print = () => document.querySelector("fieldset")!.nextElementSibling!;
const inks = () => screen.getByRole("group", { name: MATERIALS.inks.title });

describe("the materials page", () => {
  beforeEach(() => {
    forget();
    render(<MaterialsPage />);
  });

  it("names the three stocks and keeps the places other pages link to", () => {
    const stocks = document.getElementById("tung-loai")!;
    expect(
      within(stocks)
        .getAllByRole("heading", { level: 2 })
        .map((name) => name.textContent),
    ).toEqual(STOCK_GROUNDS.map(({ name }) => name));
    expect(document.querySelectorAll("#mau-tren-nen")).toHaveLength(1);
  });

  it("says where white ink is to be had", () => {
    const white = screen.getByRole("region", { name: MATERIALS.white.title });
    expect(within(white).getByRole("link", { name: /^công\snghệ\scó/ })).toHaveAttribute(
      "href",
      "/phuong-phap-in",
    );
  });

  it("prints in the picked ink over the one before, takes that off, and keeps the ink for other pages", () => {
    expect(within(inks()).getAllByRole("radio")).toHaveLength(INKS.length);
    const [first, picked] = [INKS[0]!.name, "Xanh chàm"];
    expect(within(inks()).getByRole("radio", { name: first })).toBeChecked();

    fireEvent.click(within(inks()).getByRole("radio", { name: picked }));
    expect(within(inks()).getByRole("radio", { name: picked })).toBeChecked();
    expect(within(inks()).getByText(picked)).toBeInTheDocument();
    const colours = [...print().children].map((pass) =>
      (pass.firstElementChild as HTMLElement).style.getPropertyValue("--ink"),
    );
    expect(colours).toEqual([inkCalled(first).colour, inkCalled(picked).colour]);
    expect(sessionStorage.getItem("stockflow.tried-print")).toContain(picked);

    // React listens for the old name where a browser has no `AnimationEvent`, as here.
    fireEvent(
      print().lastElementChild!.firstElementChild!,
      new Event("webkitAnimationEnd", { bubbles: true }),
    );
    expect(print().children).toHaveLength(1);
  });
});
