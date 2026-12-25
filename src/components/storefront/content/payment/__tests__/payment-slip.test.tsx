import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { tryPrint } from "@/components/storefront/home/tried-print";

import { PaymentSlip } from "../payment-slip";

const part = (name: RegExp) => screen.getByRole("button", { name });

describe("PaymentSlip", () => {
  afterEach(() => act(() => tryPrint({ name: DEFAULT_NAME })));

  it("says under each part what it sets going, before anything is pressed", () => {
    render(<PaymentSlip prints={[]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(part(/^Khi ký hợp đồng/)).toHaveAccessibleDescription(
      /xé hoặc ghép lại\. Khi nhận đủ tiền, chúng tôi xác nhận đơn hàng$/,
    );
    expect(part(/^Trước khi giao hàng/)).toHaveAccessibleDescription(
      /xé hoặc ghép lại\. Chỉ khi nhận đủ tiền, hàng mới rời kho$/,
    );
    expect(part(/^Sau khi giao hàng/)).toHaveAccessibleDescription(
      /xé hoặc ghép lại\. Chỉ khi bộ phận kế toán duyệt công nợ$/,
    );
  });

  it("tears a part off and puts it back, each part for itself, from the keyboard too", async () => {
    const user = userEvent.setup();
    render(<PaymentSlip prints={[]} />);
    // Pressed is torn off: the last part lies so from the start.
    expect(part(/^Khi ký hợp đồng/)).toHaveAttribute("aria-pressed", "false");
    expect(part(/^Sau khi giao hàng/)).toHaveAttribute("aria-pressed", "true");
    await user.click(part(/^Khi ký hợp đồng/));
    await user.tab();
    await user.keyboard("[Space]");
    expect(part(/^Khi ký hợp đồng/)).toHaveAttribute("aria-pressed", "true");
    expect(part(/^Trước khi giao hàng/)).toHaveAttribute("aria-pressed", "true");
    await user.click(part(/^Sau khi giao hàng/));
    expect(part(/^Sau khi giao hàng/)).toHaveAttribute("aria-pressed", "false");
    await user.click(part(/^Khi ký hợp đồng/));
    expect(part(/^Khi ký hợp đồng/)).toHaveAttribute("aria-pressed", "false");
    expect(part(/^Trước khi giao hàng/)).toHaveAttribute("aria-pressed", "true");
  });

  it("leads from the last part to the credit limit", () => {
    render(<PaymentSlip prints={[]} />);
    expect(
      within(screen.getAllByRole("listitem")[2]!).getByRole("link", { name: "duyệt công nợ" }),
    ).toHaveAttribute("href", "#han-muc");
  });

  it("is made out to the name the visitor tries, never to ours: that is the seller", () => {
    render(<PaymentSlip prints={[]} />);
    act(() => tryPrint({ name: "Quầy Ộ" }));
    expect(part(/^Khi ký hợp đồng/)).toHaveTextContent("Người thanh toánQuầy Ộ");
    for (const name of ["  ", DEFAULT_NAME]) {
      act(() => tryPrint({ name }));
      expect(part(/^Khi ký hợp đồng/)).toHaveTextContent("Người thanh toánTên doanh nghiệp");
    }
  });
});
