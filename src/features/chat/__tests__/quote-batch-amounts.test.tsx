import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, LINE_ID, QUOTE_ID, cardMessageJson, quotePayload } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

/** GET /quotes/{id} for the card's acceptance dialog: a carton surcharge and the amounts per batch (18/12). */
const pricingJson = (extra: Record<string, unknown> = {}) => ({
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
    {
      id: "fee-2",
      kind: "CARTON_SURCHARGE",
      amount: 180_000,
      reason: "Đóng thùng riêng theo yêu cầu",
      cartonSurchargePerCarton: 3000,
      cartons: 60,
    },
  ],
  proposed: { subtotal: 69_000_000, fees: 180_000, tax: 5_534_400, total: 74_714_400 },
  batchAmounts: [
    {
      batchNo: 1,
      deliveryDate: "2099-12-09",
      cartons: 40,
      units: 40_000,
      goods: 46_000_000,
      surcharge: 120_000,
      plateFees: 0,
      tax: 3_689_600,
      total: 49_809_600,
    },
    {
      batchNo: 2,
      cartons: 20,
      units: 20_000,
      goods: 23_000_000,
      surcharge: 60_000,
      plateFees: 0,
      tax: 1_844_800,
      total: 24_904_800,
    },
  ],
  ...extra,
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
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeEnabled(),
  );
  return dialog;
}

describe("accepting a quote in the chat: surcharge, amounts per batch, no delivery fee (18/12)", () => {
  it("shows what each batch is expected to come to: its cartons and its total", async () => {
    const dialog = within(await openAcceptDialog(pricingJson()));
    const table = within(dialog.getByRole("region", { name: "Giá trị theo đợt" }));
    expect(table.getByText("Dự kiến")).toBeInTheDocument();
    const rows = table.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent(/Đợt 1/);
    expect(rows[1]).toHaveTextContent("09/12/2099");
    expect(rows[1]).toHaveTextContent(/49\.809\.600/);
    expect(rows[2]).toHaveTextContent(/24\.904\.800/);
    expect(dialog.queryByText(/vận chuyển/i)).not.toBeInTheDocument();
  });

  it("has no table while the BE sends no batch", async () => {
    const dialog = within(await openAcceptDialog(pricingJson({ batchAmounts: [] })));
    expect(dialog.queryByRole("region", { name: "Giá trị theo đợt" })).not.toBeInTheDocument();
  });

  it("names the surcharge, how it was made and why, also on the goods it is for", async () => {
    const dialog = within(await openAcceptDialog(pricingJson()));
    expect(dialog.getByText("Phụ phí", { selector: "dt" }).nextElementSibling).toHaveTextContent(
      /180\.000/,
    );
    expect(
      dialog.getByText(/3\.000\s₫\/thùng × 60 thùng · Đóng thùng riêng theo yêu cầu/),
    ).toBeInTheDocument();
    expect(
      dialog.getByText(/^Phụ phí 3\.000\s₫\/thùng · Đóng thùng riêng theo yêu cầu$/),
    ).toBeInTheDocument();
    expect(dialog.queryByText("Phí khác")).not.toBeInTheDocument();
  });

  it("still names the delivery fee of an old quote", async () => {
    const dialog = within(
      await openAcceptDialog(
        pricingJson({
          batchAmounts: [],
          fees: [{ id: "fee-1", kind: "SHIPPING_FEE", amount: 1_070_000 }],
        }),
      ),
    );
    expect(dialog.getByText("Phí vận chuyển", { selector: "dt" })).toBeInTheDocument();
  });
});
