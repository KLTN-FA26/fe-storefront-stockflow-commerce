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
  await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
  const dialog = await screen.findByRole("dialog");
  // Accepting waits for the quote to be read (SF-UX-21).
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeEnabled(),
  );
  return dialog;
}

describe("địa chỉ giao trong hộp chấp nhận báo giá trên chat (VC-8)", () => {
  it("hiện địa chỉ, nói chấp nhận là đồng ý giao tới đó và muốn đổi thì yêu cầu Sale sửa", async () => {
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
    expect(
      within(block).getByText(/hãy bấm Yêu cầu sửa để Sale cập nhật báo giá/),
    ).toBeInTheDocument();
  });

  it("báo giá cũ không có địa chỉ: hộp chấp nhận không hiện gì thêm", async () => {
    const dialog = await openAcceptDialog(pricingJson());
    expect(
      within(dialog).queryByRole("region", { name: "Địa chỉ giao hàng" }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/đồng ý giao tới địa chỉ này/)).not.toBeInTheDocument();
  });
});
