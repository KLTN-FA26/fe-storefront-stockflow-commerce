import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { QuoteAcceptPanel } from "../components/quote-accept-panel";
import { QuoteInfoCard } from "../components/quote-summary";
import { quoteDtoSchema } from "../schemas";
import { deliveryAddressText, deliveryPlanText } from "../selectors";
import { beAddressedQuote, beDeliveryAddress, beSentQuote } from "./fixtures";

// VC-7/VC-8 (HOP-DONG-API §1.7, §6): the customer sees the address the shipping fee was priced for,
// accepting confirms it, another address is a change request; a quote sent without one shows nothing new.
const parse = (json: Record<string, unknown>) => quoteDtoSchema.parse(json);
const addressed = () => parse(beAddressedQuote);
const legacy = () => parse(beSentQuote);

function acceptForm(quote = addressed(), onRequestChanges = vi.fn()) {
  render(
    <QuoteAcceptPanel
      quote={quote}
      pending={false}
      error={null}
      onAccept={vi.fn()}
      onRequestChanges={onRequestChanges}
    />,
  );
  return onRequestChanges;
}

describe("địa chỉ giao trên báo giá — schema (VC-8)", () => {
  it("đọc deliveryAddress của báo giá; báo giá cũ không có vẫn đọc được", () => {
    expect(addressed().deliveryAddress).toEqual(beDeliveryAddress);
    expect(legacy().deliveryAddress).toBeUndefined();
    expect(parse({ ...beSentQuote, deliveryAddress: null }).deliveryAddress).toBeNull();
  });

  it("từ chối địa chỉ thiếu người nhận, số điện thoại hay phường / xã (BE không gửi được báo giá như vậy)", () => {
    for (const field of ["recipientName", "phone", "wardName"]) {
      const { [field]: _dropped, ...rest } = beDeliveryAddress as Record<string, unknown>;
      expect(quoteDtoSchema.safeParse({ ...beSentQuote, deliveryAddress: rest }).success).toBe(
        false,
      );
    }
  });
});

describe("địa chỉ giao trên báo giá — selectors", () => {
  it("ghép người nhận · số điện thoại · địa chỉ; null khi báo giá không có địa chỉ", () => {
    expect(deliveryAddressText(addressed())).toBe(
      "Nguyễn Hoài Nam · 0908111222 · 12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    );
    expect(deliveryAddressText(legacy())).toBeNull();
  });

  it("có địa chỉ thì kế hoạch giao không nhắc lại tỉnh", () => {
    expect(deliveryPlanText(addressed())).toBe("Dự kiến giao 2 đợt");
    expect(
      deliveryPlanText({ plannedDeliveryBatches: 2, deliveryProvinceName: "Bình Dương" }),
    ).toBe("Dự kiến giao 2 đợt · Giao tại Bình Dương");
  });
});

describe("địa chỉ giao trên trang báo giá", () => {
  it("thẻ thông tin hiện người nhận, số điện thoại và địa chỉ; không lộ gì của ngân sách vận chuyển", () => {
    render(<QuoteInfoCard quote={addressed()} status="SENT" />);
    expect(screen.getByRole("heading", { name: "Địa chỉ giao hàng" })).toBeInTheDocument();
    expect(screen.getByText("Nguyễn Hoài Nam")).toBeInTheDocument();
    expect(screen.getByText(/0908111222/)).toBeInTheDocument();
    expect(
      screen.getByText("12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh"),
    ).toBeInTheDocument();
    expect(screen.getByText("Dự kiến giao 2 đợt")).toBeInTheDocument();
    expect(screen.queryByText(/ngân sách|phụ phí|loại xe|Ahamove/i)).not.toBeInTheDocument();
  });

  it("báo giá cũ không có địa chỉ: thẻ thông tin không hiện gì thêm", () => {
    render(<QuoteInfoCard quote={legacy()} status="SENT" />);
    expect(screen.queryByRole("heading", { name: "Địa chỉ giao hàng" })).not.toBeInTheDocument();
    expect(screen.queryByText("Nguyễn Hoài Nam")).not.toBeInTheDocument();
  });
});

describe("địa chỉ giao khi chấp nhận trên trang báo giá (VC-8)", () => {
  it("nói chấp nhận là đồng ý giao tới địa chỉ này, và mở yêu cầu sửa khi muốn địa chỉ khác", async () => {
    const user = userEvent.setup();
    const onRequestChanges = acceptForm();
    const block = screen.getByRole("region", { name: "Địa chỉ giao hàng" });
    expect(within(block).getByText("Nguyễn Hoài Nam")).toBeInTheDocument();
    expect(
      within(block).getByText(/Chấp nhận báo giá là đồng ý giao tới địa chỉ này/),
    ).toBeInTheDocument();
    expect(within(block).getByText(/Muốn giao tới địa chỉ khác/)).toBeInTheDocument();
    // One change-request button, the one beside "Chấp nhận báo giá", which the hints name.
    expect(within(block).getByText(/hãy bấm Yêu cầu sửa/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Yêu cầu sửa/ })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Yêu cầu sửa" }));
    expect(onRequestChanges).toHaveBeenCalledTimes(1);
  });

  it("hộp xác nhận nhắc lại địa chỉ giao", async () => {
    const user = userEvent.setup();
    acceptForm();
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "Giao tới: Nguyễn Hoài Nam · 0908111222 · 12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh.",
    );
  });

  it("báo giá cũ không có địa chỉ: phần chấp nhận và hộp xác nhận không nói gì về địa chỉ", async () => {
    const user = userEvent.setup();
    acceptForm(legacy());
    expect(screen.queryByRole("region", { name: "Địa chỉ giao hàng" })).not.toBeInTheDocument();
    expect(screen.queryByText(/đồng ý giao tới địa chỉ này/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    expect(await screen.findByRole("dialog")).not.toHaveTextContent("Giao tới:");
  });
});
