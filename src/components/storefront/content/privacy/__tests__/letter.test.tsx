import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { forget, triedPrint, tryPrint } from "@/components/storefront/home/tried-print";
import { PRIVACY } from "@/content/pages/privacy";

import { Letter } from "../letter";

const { letter } = PRIVACY;
const KEY = "stockflow.tried-print";
const NAME = "Cà Phê Sáng";
const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: letter.field.label });
const type = (name: string) => fireEvent.change(field(), { target: { value: name } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const barsOver = () => act(() => vi.advanceTimersByTime(1200));

beforeEach(() => {
  vi.useFakeTimers();
  act(() => forget());
});
afterEach(() => vi.useRealTimers());

describe("Letter", () => {
  it("says that nothing is kept, and names what it keeps as soon as a name is typed", () => {
    render(<Letter />);
    expect(screen.getByText(letter.none.says)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    type(NAME);
    expect(screen.getByText(letter.name.says)).toBeInTheDocument();
    expect(field()).toHaveValue(NAME);
    expect(sessionStorage.getItem(KEY)).toContain(NAME);
  });

  it("erases the name from the tab at once, and holds it nowhere once the bars are over it", () => {
    act(() => tryPrint({ name: NAME, ink: "Xanh thông" }));
    const { container } = render(<Letter />);
    expect(screen.getByText("Xanh thông")).toBeInTheDocument();

    press(letter.actions.name);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(triedPrint().name).toBe(DEFAULT_NAME);

    barsOver();
    expect(container.innerHTML).not.toContain(NAME);
    expect(container.innerHTML).not.toContain("Xanh thông");
    expect(screen.getByRole("status")).toHaveTextContent(letter.spoken.name);
    expect(screen.getByText(letter.gone.says)).toBeInTheDocument();
  });

  it("gives the strip back to be typed on after that", () => {
    act(() => tryPrint({ name: NAME }));
    render(<Letter />);
    press(letter.actions.name);
    expect(field()).toHaveAttribute("readonly");
    barsOver();

    press(letter.actions.gone);
    expect(field()).toHaveFocus();
    expect(field()).not.toHaveAttribute("readonly");
    expect(screen.getByText(letter.none.says)).toBeInTheDocument();
  });

  it("speaks of the ink alone where no name was typed, and starts over once it is erased", () => {
    act(() => tryPrint({ ink: "Xanh thông" }));
    render(<Letter />);
    expect(screen.getByText(letter.ink.says)).toBeInTheDocument();

    press(letter.actions.ink);
    barsOver();
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(letter.spoken.ink);
    expect(screen.getByText(letter.none.says)).toBeInTheDocument();
    // The button that was pressed is gone: the reader is not left nowhere.
    expect(field()).toHaveFocus();
  });

  it("lets the site's own name be typed, and an emptied field leaves no product without a name", () => {
    render(<Letter />);
    type(DEFAULT_NAME);
    expect(field()).toHaveValue(DEFAULT_NAME);

    type("");
    expect(field()).toHaveValue("");
    expect(triedPrint().name).toBe(DEFAULT_NAME);
  });
});
