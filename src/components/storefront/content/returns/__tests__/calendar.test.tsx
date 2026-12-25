import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Calendar } from "../calendar";

const field = () => screen.getByRole("textbox", { name: "Ngày nhận hàng" });
const said = (text: string) => screen.getAllByText(text).length > 0;

describe("Calendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T03:00:00Z") });
  });
  afterEach(() => vi.useRealTimers());

  it("names no day before the visitor's own clock is there", () => {
    const sent = document.createElement("div");
    sent.innerHTML = renderToString(<Calendar />);
    expect(sent).toHaveTextContent("7 ngày kể từ ngày giao");
    expect(sent).not.toHaveTextContent(/\d\/\d/);
    expect(sent.querySelector("input")).toBeNull();
  });

  it("names the last day for goods that came today, and the days before it", () => {
    render(<Calendar />);
    expect(said("Nếu nhận hàng hôm nay:")).toBe(true);
    expect(said("hết thứ Năm, 31/12")).toBe(true);
    for (const day of ["25/12", "26/12", "27/12", "28/12", "29/12", "30/12"]) {
      expect(screen.getByText(day)).toBeInTheDocument();
    }
    expect(field()).toHaveValue("24/12/2026");
  });

  it("goes a day back or ahead, by its buttons and by the arrow keys", async () => {
    const user = userEvent.setup();
    render(<Calendar />);
    await user.click(screen.getByRole("button", { name: "Ngày trước" }));
    expect(field()).toHaveValue("23/12/2026");
    expect(said("Nếu nhận hàng ngày 23/12:")).toBe(true);
    expect(said("hết thứ Tư, 30/12")).toBe(true);
    await user.click(field());
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(field()).toHaveValue("25/12/2026");
    expect(field()).toHaveFocus();
    expect(said("hết thứ Sáu, 01/01")).toBe(true);
  });

  it("takes a day as it is written here, and says so where it reads none", async () => {
    const user = userEvent.setup();
    render(<Calendar />);
    await user.clear(field());
    await user.type(field(), "20/12/2026");
    expect(said("hết Chủ nhật, 27/12")).toBe(true);
    await user.clear(field());
    await user.type(field(), "45/12/2026");
    expect(said("hết Chủ nhật, 27/12")).toBe(true);
    await user.tab();
    expect(field()).toHaveValue("45/12/2026");
    expect(field()).toBeInvalid();
    expect(field()).toHaveAccessibleDescription("Nhập ngày gần đây, theo dạng 24/12/2026");
    await user.clear(field());
    expect(field()).toBeValid();
    await user.tab();
    expect(field()).toHaveValue("20/12/2026");
  });

  it("does not take a day more than a year off", async () => {
    const user = userEvent.setup();
    render(<Calendar />);
    await user.clear(field());
    await user.type(field(), "24/12/2024{Enter}");
    expect(field()).toBeInvalid();
    expect(said("hết thứ Năm, 31/12")).toBe(true);
  });

  it("says a new last day aloud", async () => {
    const user = userEvent.setup();
    const { container } = render(<Calendar />);
    const spoken = container.querySelector("[aria-live=polite]");
    expect(spoken).toBeEmptyDOMElement();
    await user.click(screen.getByRole("button", { name: "Ngày sau" }));
    expect(spoken).toHaveTextContent("Nếu nhận hàng ngày 25/12: hết thứ Sáu, 01/01");
  });
});
