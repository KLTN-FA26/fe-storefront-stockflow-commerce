import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, LINE_ID, QUOTE_ID, cardMessageJson, quotePayload } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

/** GET /quotes/{id} for the card's acceptance dialog: a carton surcharge and the shipping fee's detail. */
const pricingJson = (shippingFeeDetail?: Record<string, unknown>) => ({
  id: QUOTE_ID,
  lines: [
    {
      id: LINE_ID,
      lineNo: 1,
      sku: "LY-GIAY-DEMO-12OZ-XANH",
      unitsPerCarton: 1000,
      cartonSurchargePerCarton: 3000,
      cartonSurchargeReason: "Đóng thùng riêng theo yêu cầu",
    },
  ],
  fees: [
    { id: "fee-1", kind: "SHIPPING_FEE", amount: 1_070_000 },
    {
      id: "fee-2",
      kind: "CARTON_SURCHARGE",
      amount: 180_000,
      reason: "Đóng thùng riêng theo yêu cầu",
      cartonSurchargePerCarton: 3000,
      cartons: 60,
    },
  ],
  proposed: { subtotal: 69_000_000, fees: 1_250_000, tax: 5_620_000, total: 75_870_000 },
  ...(shippingFeeDetail ? { shippingFeeDetail } : {}),
});

const roadDetail = {
  revision: 1,
  sent: true,
  policyVersionNo: 3,
  status: "ROAD",
  km: 32.5,
  bandCode: "B2",
  bandChosenByHand: false,
  batches: [
    {
      batchNo: 1,
      volumeM3: 2.4,
      dropFee: 300_000,
      volumeFee: 360_000,
      extraKmFee: 410_000,
      subtotal: 1_070_000,
      minimumApplied: false,
      fee: 1_070_000,
    },
  ],
  distanceFee: 1_070_000,
  shippingFee: 1_070_000,
};

async function openAcceptDialog(pricing: Record<string, unknown>) {
  vi.spyOn(api, "get").mockResolvedValue({ data: pricing });
  const user = userEvent.setup();
  const message = chatMessageDtoSchema.parse(
    cardMessageJson("QUOTE", quotePayload(), { customerActions: ["ACCEPT", "REQUEST_CHANGES"] }),
  );
  renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={true} />,
  );
  await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
  const dialog = await screen.findByRole("dialog");
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeEnabled(),
  );
  return dialog;
}

describe("phí vận chuyển và phụ phí theo thùng trong hộp chấp nhận báo giá trên chat", () => {
  it("hiện chi tiết phí vận chuyển: tổng chưa VAT, quãng đường, từng đợt; không lộ mã bậc giá", async () => {
    const dialog = within(await openAcceptDialog(pricingJson(roadDetail)));
    expect(dialog.getByText("Chi tiết phí vận chuyển")).toBeInTheDocument();
    expect(dialog.getByText("32,5 km")).toBeInTheDocument();
    expect(dialog.queryByText("B2")).not.toBeInTheDocument();
    expect(dialog.getByText("Đợt 1 · 2,4 m³")).toBeInTheDocument();
    expect(dialog.getByText("Phí km vượt").nextElementSibling).toHaveTextContent(/410\.000/);
    expect(dialog.getByText(/Chưa gồm VAT/)).toBeInTheDocument();
  });

  it("phí chưa tính được: một câu giải thích, không con số", async () => {
    const dialog = within(
      await openAcceptDialog(
        pricingJson({ status: "NO_DESTINATION", bandChosenByHand: false, policyVersionNo: 3 }),
      ),
    );
    expect(dialog.getByText(/Chưa định vị địa chỉ giao/)).toBeInTheDocument();
    expect(dialog.queryByText("Đợt 1", { exact: false })).not.toBeInTheDocument();
  });

  it("gọi tên phụ phí theo thùng, ghi đơn giá/thùng × số thùng và lý do, cả trên dòng hàng", async () => {
    const dialog = within(await openAcceptDialog(pricingJson()));
    expect(dialog.getByText("Phụ phí theo thùng").nextElementSibling).toHaveTextContent(/180\.000/);
    expect(
      dialog.getByText(/3\.000\s₫\/thùng × 60 thùng · Đóng thùng riêng theo yêu cầu/),
    ).toBeInTheDocument();
    expect(
      dialog.getByText(/^Phụ phí 3\.000\s₫\/thùng · Đóng thùng riêng theo yêu cầu$/),
    ).toBeInTheDocument();
    expect(dialog.queryByText("Phí khác")).not.toBeInTheDocument();
    expect(dialog.queryByText("Chi tiết phí vận chuyển")).not.toBeInTheDocument();
  });
});
