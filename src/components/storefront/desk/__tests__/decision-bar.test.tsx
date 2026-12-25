import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DecisionBar } from "../decision-bar";

describe("DecisionBar", () => {
  it("is a place of its own on the page, found by its name, with what it is about before its buttons", async () => {
    const accept = vi.fn();
    render(
      <DecisionBar
        label="Trả lời báo giá"
        tone="moss"
        actions={
          <>
            <button type="button">Yêu cầu sửa</button>
            <button type="button" onClick={accept}>
              Chấp nhận báo giá
            </button>
          </>
        }
      >
        Tổng có thuế GTGT 62.640.000 ₫
      </DecisionBar>,
    );
    const bar = screen.getByRole("region", { name: "Trả lời báo giá" });
    expect(bar).toHaveTextContent(/^Tổng có thuế GTGT 62\.640\.000 ₫Yêu cầu sửaChấp nhận báo giá$/);
    await userEvent.click(within(bar).getByRole("button", { name: "Chấp nhận báo giá" }));
    expect(accept).toHaveBeenCalledOnce();
  });
});
