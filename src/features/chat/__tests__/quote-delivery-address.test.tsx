import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, LINE_ID, QUOTE_ID, cardMessageJson, quotePayload } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

/** GET /quotes/{id} for the card's acceptance dialog, with the delivery address when given (VC-8). */
const pricingJson = (deliveryAddress?: Record<string, unknown>) => ({
  id: QUOTE_ID,
  lines: [
    {
      id: LINE_ID,
      lineNo: 1,
      sku: "LY-GIAY-DEMO-12OZ-XANH",
      cartons: 60,
      unitsPerCarton: 1000,
    },
  ],
  ...(deliveryAddress ? { deliveryAddress } : {}),
});

async function openAcceptDialog(pricing: Record<string, unknown>) {
  vi.spyOn(api, "get").mockResolvedValue({ data: pricing });
  const user = userEvent.setup();
  const message = chatMessageDtoSchema.parse(
    cardMessageJson("QUOTE", quotePayload(), { customerActions: ["ACCEPT", "REQUEST_CHANGES"] }),
  );
  renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={true} />,
  );
  await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
  const dialog = await screen.findByRole("dialog");
  // Accepting waits for the quote to be read (SF-UX-21).
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeEnabled(),
  );
  return dialog;
}

describe("the delivery address where a quote is accepted in the chat (VC-8)", () => {
  it("shows it, says that accepting agrees to it, and that another one is a change request", async () => {
    const dialog = await openAcceptDialog(
      pricingJson({
        recipientName: "Trần Thu Hà",
        phone: "0912345678",
        line1: "45 Tràng Tiền",
        wardName: "Phường Hoàn Kiếm",
        provinceName: "Thành phố Hà Nội",
      }),
    );
    const block = within(dialog).getByRole("region", { name: "Địa chỉ giao hàng" });
    expect(within(block).getByText("Trần Thu Hà")).toBeInTheDocument();
    expect(
      within(block).getByText("45 Tràng Tiền, Phường Hoàn Kiếm, Thành phố Hà Nội"),
    ).toBeInTheDocument();
    expect(
      within(block).getByText(/Chấp nhận báo giá là đồng ý giao tới địa chỉ này/),
    ).toBeInTheDocument();
    // Another quantity or address: the hint's "Yêu cầu sửa" swaps to the change-request dialog.
    const user = userEvent.setup();
    const hint = within(dialog)
      .getByText(/Muốn đổi số lượng hoặc địa chỉ giao, hãy bấm/)
      .closest("p")!;
    await user.click(within(hint).getByRole("button", { name: "Yêu cầu sửa" }));
    expect(await screen.findByRole("button", { name: "Gửi yêu cầu sửa" })).toBeInTheDocument();
  });

  it("reads an address with parts missing: shows what there is", async () => {
    const dialog = await openAcceptDialog(
      pricingJson({ recipientName: "Trần Thu Hà", provinceName: "Thành phố Hà Nội" }),
    );
    const block = within(dialog).getByRole("region", { name: "Địa chỉ giao hàng" });
    expect(within(block).getByText("Trần Thu Hà")).toBeInTheDocument();
    expect(within(block).getByText("Thành phố Hà Nội")).toBeInTheDocument();
  });

  it("tells the goods, each fee, the tax and the total apart (14 BR-09)", async () => {
    const dialog = await openAcceptDialog({
      ...pricingJson(),
      fees: [
        { id: "fee-1", kind: "PLATE_FEE", amount: 1_500_000 },
        { id: "fee-2", kind: "SHIPPING_FEE", amount: 2_000_000 },
      ],
      proposed: { subtotal: 69_000_000, fees: 3_500_000, tax: 5_800_000, total: 78_300_000 },
    });
    const row = (label: string) => within(dialog).getByText(label).nextElementSibling;
    expect(row("Tiền hàng")).toHaveTextContent(/69\.000\.000/);
    expect(row("Phí khuôn / bản in")).toHaveTextContent(/1\.500\.000/);
    expect(row("Phí vận chuyển")).toHaveTextContent(/2\.000\.000/);
    expect(row("Thuế GTGT")).toHaveTextContent(/5\.800\.000/);
    expect(row("Tổng có thuế GTGT")).toHaveTextContent(/78\.300\.000/);
  });

  it("says nothing of an address on an old quote that has none", async () => {
    const dialog = await openAcceptDialog(pricingJson());
    expect(
      within(dialog).queryByRole("region", { name: "Địa chỉ giao hàng" }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/đồng ý giao tới địa chỉ này/)).not.toBeInTheDocument();
  });
});
