import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { deliveryAddressLine, hasDeliveryAddress } from "@/lib/domain/quote-delivery-address";

import { QuoteAcceptDialog } from "../components/quote-accept-dialog";
import { QuoteNext } from "../components/quote-next";
import { QuoteDelivery } from "../components/quote-terms";
import { quoteDtoSchema } from "../schemas";
import { deliveryPlanText, recipientOf } from "../selectors";
import { beAddressedQuote, beDeliveryAddress, beSentQuote } from "./fixtures";

import type { Quote } from "../types";

// E-SF4 (HOP-DONG-API-2 §C1 QF): the delivery plan the offer was last sent with, each part only when set.
// VC-7/VC-8 (HOP-DONG-API §1.7, §6): the customer sees the address the price was made for, accepting confirms it,
// another address is a change request; a quote sent without one shows nothing new.
const parse = (json: Record<string, unknown>) => quoteDtoSchema.parse(json);
const addressed = () => parse(beAddressedQuote);
const legacy = () => parse(beSentQuote);

const dialogOf = (quote: Quote) =>
  render(
    <QuoteAcceptDialog
      quote={quote}
      open
      onOpenChange={vi.fn()}
      pending={false}
      error={undefined}
      onAccept={vi.fn()}
    />,
  );

describe("where a quote is delivered, as the BE says it", () => {
  it("reads the plan and the address; an older quote without them still opens", () => {
    expect(addressed()).toMatchObject({
      plannedDeliveryBatches: 2,
      deliveryProvinceCode: "79",
      deliveryAddress: beDeliveryAddress,
    });
    expect(legacy().plannedDeliveryBatches).toBeUndefined();
    expect(legacy().deliveryAddress).toBeUndefined();
    expect(parse({ ...beSentQuote, deliveryAddress: null }).deliveryAddress).toBeNull();
  });

  it("shows what there is of an address with parts missing (HOP-DONG-API §6)", () => {
    const { deliveryAddress } = parse({
      ...beSentQuote,
      deliveryAddress: { recipientName: "Nguyễn Hoài Nam", provinceName: "Thành phố Hồ Chí Minh" },
    });
    expect(recipientOf(deliveryAddress!)).toBe("Nguyễn Hoài Nam");
    expect(deliveryAddressLine(deliveryAddress!)).toBe("Thành phố Hồ Chí Minh");
    expect(hasDeliveryAddress(parse({ ...beSentQuote, deliveryAddress: {} }).deliveryAddress)).toBe(
      false,
    );
  });

  it("says each part of the plan only where it is known, and no province beside a full address", () => {
    expect(
      deliveryPlanText({ plannedDeliveryBatches: 2, deliveryProvinceName: "Bình Dương" }),
    ).toBe("Dự kiến giao 2 đợt · Giao tại Bình Dương");
    expect(deliveryPlanText({ plannedDeliveryBatches: 3 })).toBe("Dự kiến giao 3 đợt");
    expect(deliveryPlanText({ deliveryProvinceName: "Hà Nội" })).toBe("Giao tại Hà Nội");
    expect(
      deliveryPlanText({ plannedDeliveryBatches: null, deliveryProvinceName: " " }),
    ).toBeNull();
    expect(deliveryPlanText(addressed())).toBe("Dự kiến giao 2 đợt");
  });
});

describe("the delivery on the quote's page", () => {
  it("names who takes the goods in, the number and the address, and nothing of how we ship", () => {
    render(<QuoteDelivery quote={addressed()} answering />);
    const delivery = within(screen.getByRole("region", { name: "Giao hàng" }));
    expect(delivery.getByText("Nguyễn Hoài Nam · 0908 111 222")).toBeInTheDocument();
    expect(
      delivery.getByText("12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh"),
    ).toBeInTheDocument();
    expect(delivery.getByText("Dự kiến giao 2 đợt")).toBeInTheDocument();
    expect(
      delivery.getByText(/Chấp nhận báo giá là đồng ý giao tới địa chỉ này/),
    ).toBeInTheDocument();
    expect(delivery.queryByText(/ngân sách|phụ phí|loại xe|Ahamove/i)).not.toBeInTheDocument();
  });

  it("asks for no agreement once the quote cannot be accepted", () => {
    render(<QuoteDelivery quote={addressed()} />);
    expect(screen.getByText("Giá đã gồm giao tới địa chỉ này.")).toBeInTheDocument();
    expect(screen.queryByText(/đồng ý giao tới/)).not.toBeInTheDocument();
  });

  it("keeps to the day asked for on a quote without an address, and is not there without either", () => {
    const { rerender } = render(<QuoteDelivery quote={legacy()} />);
    expect(screen.getByText("09/12/2099")).toBeInTheDocument();
    expect(screen.queryByText("Địa chỉ giao hàng")).not.toBeInTheDocument();
    rerender(<QuoteDelivery quote={{ ...legacy(), requestedDeliveryDate: null }} />);
    expect(screen.queryByRole("region", { name: "Giao hàng" })).not.toBeInTheDocument();
  });
});

describe("the address when accepting (VC-8)", () => {
  it("opens the change request for another quantity or address", async () => {
    const onRequestChanges = vi.fn();
    render(<QuoteNext quote={addressed()} pending={false} onRequestChanges={onRequestChanges} />);
    const hint = screen.getByText(/Muốn đổi số lượng hoặc địa chỉ giao, hãy bấm/);
    await userEvent
      .setup()
      .click(within(hint.closest("p")!).getByRole("button", { name: "Yêu cầu sửa" }));
    expect(onRequestChanges).toHaveBeenCalledTimes(1);
  });

  it("says the address again before the last yes", () => {
    dialogOf(addressed());
    expect(within(screen.getByRole("dialog")).getByText("Giao tới").nextSibling).toHaveTextContent(
      "Nguyễn Hoài Nam · 0908 111 22212 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    );
  });

  it("says nothing of an address on a quote without one", () => {
    dialogOf(legacy());
    expect(within(screen.getByRole("dialog")).queryByText("Giao tới")).not.toBeInTheDocument();
  });

  it("offers another quantity only, where no address was priced", () => {
    render(<QuoteNext quote={legacy()} pending={false} onRequestChanges={vi.fn()} />);
    expect(screen.getByText(/Muốn đổi số lượng, hãy bấm/)).toBeInTheDocument();
  });
});
