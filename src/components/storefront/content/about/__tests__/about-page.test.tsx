import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { INKS } from "@/components/storefront/home/cup-demo-artwork";
import { tryPrint } from "@/components/storefront/home/tried-print";
import { ABOUT } from "@/content/pages/about";

import { AboutPage } from "../../about-page";

vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => false }));
// Nothing can be measured without a canvas: every name is set on one line.
vi.mock("../../../cup-print/lettering", () => ({
  setName: (_: unknown, name: string, face: object) => ({
    face: { spacing: 0.1, ...face },
    size: 7,
    tall: 5,
    lines: [{ text: name, wide: 50, y: 5 }],
  }),
}));
vi.mock("../../../cup-print", async (original) => ({
  ...(await original<object>()),
  loadCupFace: () => Promise.resolve(),
}));

const page = async () => {
  const shown = render(<AboutPage imprint={<p>CÔNG TY TNHH A</p>} />);
  // The names come once their face is loaded.
  await act(async () => {});
  return shown;
};

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  act(() => tryPrint({ name: "StockFlow", ink: "Đỏ mận" }));
});

describe("the about page", () => {
  it("says what the company is, who it is, and three things to know of it, each with its page", async () => {
    await page();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Giới thiệu");
    expect(screen.getByText("CÔNG TY TNHH A")).toBeInTheDocument();
    const { made, served } = ABOUT;
    for (const { text, link } of [{ ...made, text: made.lines.join(" ") }, ...served]) {
      const statement = screen.getByRole("heading", { level: 2, name: text }).closest("section")!;
      const links = within(statement)
        .queryAllByRole("link")
        .map((shown) => [shown.textContent, shown.getAttribute("href")]);
      // Whom to speak to has no page of its own but the next one, which the page ends on.
      expect(links).toEqual(link ? [[link.label, link.href]] : []);
    }
  });

  it("prints the visitor's name on every piece, and again when it changes", async () => {
    const { container } = await page();
    const lettered = () => container.querySelector("#piece-name")!.textContent;
    expect(lettered()).toBe("STOCKFLOWSTOCKFLOW");
    act(() => tryPrint({ name: "Trà Đường Phố" }));
    expect(lettered()).toBe("TRÀ ĐƯỜNG PHỐTRÀ ĐƯỜNG PHỐ");
    // An emptied field is the sample's name, as on the cup.
    act(() => tryPrint({ name: "  " }));
    expect(lettered()).toBe("STOCKFLOWSTOCKFLOW");
  });

  it("names the two inks on their patches, and lets either be taken off the sheet", async () => {
    await page();
    const patches = screen.getByRole("group", { name: ABOUT.sheet.inks });
    expect(within(patches).getByRole("checkbox", { name: "Đỏ mận" })).toBeChecked();
    const second = within(patches).getByRole("checkbox", { name: "Xanh lá" });
    await userEvent.click(second);
    expect(second).not.toBeChecked();
    act(() => tryPrint({ ink: "Xanh rêu" }));
    expect(within(patches).getByRole("checkbox", { name: "Xanh rêu" })).toBeChecked();
    // The visitor's choice stays while the ink itself is another.
    expect(within(patches).getByRole("checkbox", { name: "Vàng cát" })).not.toBeChecked();
  });

  it("has a name for the second ink of every print on offer", () => {
    for (const { name } of INKS) expect(ABOUT.sheet.second[name]).toBeTruthy();
  });

  it("puts a star over the hills with the season's inks, and a sun with those of every day", async () => {
    const { container } = await page();
    const suns = () => container.querySelectorAll("#piece-second circle").length;
    expect(suns()).toBe(0);
    act(() => tryPrint({ ink: "Nâu cà phê" }));
    expect(suns()).toBe(2);
  });
});
