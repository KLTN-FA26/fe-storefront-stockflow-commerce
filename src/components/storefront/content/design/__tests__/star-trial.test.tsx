import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INKS } from "@/components/storefront/home/cup-demo-artwork";
import { tryPrint } from "@/components/storefront/home/tried-print";
import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { describePreflightRule } from "@/features/product-design/preflight-messages";

import { StarTrial } from "../star-trial";
import { VIEW } from "../template";

const PASSED = "Đạt. Không phát hiện vấn đề nào.";
const OUTSIDE = "Lỗi. Phần tử nằm ngoài vùng in và sẽ bị cắt mất.";
const NEAR_THE_EDGE = "Lưu ý. Phần tử vượt vùng an toàn, có thể bị xén khi cắt.";

const rule = (name: string) => screen.getByRole("button", { name });
const star = () => screen.getByRole("button", { name: "Ngôi sao bên trái" });
const said = () => screen.getByRole("status");

describe("StarTrial", () => {
  beforeEach(() => {
    render(<StarTrial print={null} lines={null} />);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    act(() => tryPrint({ ink: INKS[0]!.name }));
  });

  it("speaks as the check of the design tool does", () => {
    for (const each of DESIGN_GUIDE.trial.rules)
      // The page draws a paper cup's wall: its edges are glued.
      expect(each.why).toBe(
        describePreflightRule({ rule: each.rule, values: { seamMode: "GLUE" } }),
      );
    expect(DESIGN_GUIDE.resolution.pair[0]!.text).toBe(
      describePreflightRule({ rule: "DPI_BELOW_MIN", values: { dpi: 72, minDpi: 300 } }),
    );
  });

  it("puts the star where a rule breaks, says what the check says, and puts it back", async () => {
    const user = userEvent.setup();
    expect(said()).toBeEmptyDOMElement();
    for (const { name, verdict, why } of DESIGN_GUIDE.trial.rules) {
      await user.click(rule(name));
      expect(screen.getAllByRole("button", { pressed: true })).toEqual([rule(name)]);
      expect(said()).toHaveTextContent(`${verdict}. ${why}`);
    }
    await user.click(rule("Đường nối"));
    expect(screen.queryByRole("button", { pressed: true })).toBeNull();
    expect(said()).toHaveTextContent(PASSED);
  });

  it("moves the star from the keyboard, and with Enter back to its place", async () => {
    const user = userEvent.setup();
    act(() => star().focus());
    expect(star()).toHaveAccessibleDescription(/phím mũi tên.*nhấn Enter để đưa về chỗ cũ/);
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
    // Read out once it has come to rest, not at every step.
    expect(said()).toBeEmptyDOMElement();
    expect(await screen.findByText(NEAR_THE_EDGE)).toBe(said());
    await user.keyboard("{Shift>}{ArrowUp}{ArrowUp}{/Shift}");
    expect(await screen.findByText(OUTSIDE)).toBe(said());
    expect(rule("Vùng in")).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Enter}");
    expect(said()).toHaveTextContent(PASSED);
  });

  it("follows the pointer that holds the star, and a click alone puts it back", async () => {
    const user = userEvent.setup();
    // A pixel is a millimetre of the template here.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ width: VIEW.wide, height: VIEW.high }),
    );
    const at = (clientY: number) => ({ target: star(), coords: { clientX: 0, clientY } });
    await user.pointer([{ keys: "[MouseLeft>]", ...at(0) }, at(-10), at(-30)]);
    // Still in the hand: shown, not yet read out.
    expect(await screen.findByRole("button", { pressed: true })).toBe(rule("Vùng in"));
    expect(said()).toBeEmptyDOMElement();
    await user.pointer({ keys: "[/MouseLeft]", ...at(-30) });
    fireEvent.lostPointerCapture(star());
    expect(said()).toHaveTextContent(OUTSIDE);
    await act(() => new Promise((done) => setTimeout(done)));
    await user.click(star());
    expect(said()).toHaveTextContent(PASSED);
  });

  it("calls the piece by what is printed there in the visitor's ink", () => {
    act(() => tryPrint({ ink: "Xanh chàm" }));
    expect(screen.getByRole("button", { name: "Mặt trời bên trái" })).toHaveAccessibleDescription(
      /^Kéo mặt trời/,
    );
  });
});
