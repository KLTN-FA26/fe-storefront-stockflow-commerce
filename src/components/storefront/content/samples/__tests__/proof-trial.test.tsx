import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { PRINT_SAMPLES } from "@/content/pages/print-samples";

import { PrintSamplesPage } from "../../samples-page";

const button = (name: string) => screen.getByRole("button", { name });
const said = () => screen.getByRole("status");
/** The proofs that have an answer, by what is printed on their line. */
const answers = () =>
  [...document.querySelectorAll("[data-given] [data-answer]")].map((word) => word.textContent);

describe("PrintSamplesPage", () => {
  beforeEach(() => {
    render(<PrintSamplesPage />);
  });

  it("prints a proof again once for free, then speaks of the cost, and still takes an approval", async () => {
    const user = userEvent.setup();
    expect(said()).toHaveTextContent("Lần 1 trên 2");
    expect(answers()).toEqual([]);

    await user.click(button("Thử yêu cầu in lại"));
    expect(said()).toHaveTextContent("Lần 2 trên 2");
    expect(answers()).toEqual(["Yêu cầu in lại"]);

    await user.click(button("Thử yêu cầu in lại"));
    expect(said()).toHaveTextContent("hai bên thỏa thuận chi phí trước khi in");
    expect(answers()).toEqual(["Yêu cầu in lại"]);

    await user.click(button("Thử duyệt"));
    expect(said()).toHaveTextContent("In hàng loạt");
    expect(answers()).toEqual(["Yêu cầu in lại", "Đã duyệt"]);
  });

  it("keeps the second sheet bare until a second proof is asked for", async () => {
    const user = userEvent.setup();
    const [, second] = screen.getAllByRole("listitem").slice(0, 2);
    expect(second).toHaveTextContent("Mẫu in lần 2Chưa in");
    await user.click(button("Thử yêu cầu in lại"));
    expect(second).not.toHaveTextContent("Chưa in");
    expect(second).toHaveTextContent("Màu nâu cà phê");
  });

  it("has no button left that does nothing: past the free proofs the same one starts anew", async () => {
    const user = userEvent.setup();
    const again = button("Thử yêu cầu in lại");
    await user.click(again);
    await user.click(again);
    expect(again).toHaveAccessibleName("Thử lại từ đầu");
    await user.click(again);
    expect(said()).toHaveTextContent("Lần 1 trên 2");
    expect(answers()).toEqual([]);
  });

  it("goes back to the beginning on the button that approved, from the keyboard too", async () => {
    const user = userEvent.setup();
    button("Thử duyệt").focus();
    await user.keyboard("{Enter}");
    expect(answers()).toEqual(["Đã duyệt"]);
    expect(button("Thử lại từ đầu")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Thử yêu cầu in lại" })).toBeNull();

    await user.keyboard("{Enter}");
    expect(said()).toHaveTextContent("Lần 1 trên 2");
    expect(answers()).toEqual([]);
  });

  it("does not take a double click for two answers", async () => {
    await userEvent.setup().dblClick(button("Thử duyệt"));
    expect(said()).toHaveTextContent("In hàng loạt");
  });

  it("keeps the places other pages lead to, each under a heading of its own", () => {
    expect([PRINT_SAMPLES.steps.id, PRINT_SAMPLES.count.id]).toEqual(["cac-buoc", "mien-phi"]);
    for (const { id, title } of [PRINT_SAMPLES.steps, PRINT_SAMPLES.count])
      expect(document.querySelector(`#${id} h2`), id).toHaveTextContent(title);
  });
});
