/** P8 (hợp đồng API P8 §C; 15 §4.5, §5.2; TT-11): thông tin hoàn 4 số, khách chọn hoàn / giữ làm khoản trừ. */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderRefundCard } from "../components/order-refund-card";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

const order = (over: Record<string, unknown> = {}) => orderDtoSchema.parse({ ...beOrder, ...over });
const REDUCTION_ID = "9a9a9a9a-0000-4000-8000-000000000001";
const PAYABLE_ID = "7b7b7b7b-0000-4000-8000-000000000001";

const payable = (over: Record<string, unknown> = {}) => ({
  payableId: PAYABLE_ID,
  orderId,
  sourceKind: "REDUCTION",
  sourceLabel: "REDUCTION",
  sourceId: REDUCTION_ID,
  amount: 120_000,
  cancelled: false,
  createdAt: "2026-12-12T03:00:00Z",
  canChooseCredit: true,
  version: 3,
  ...over,
});
const refund = (over: Record<string, unknown> = {}) => ({
  orderId,
  currency: "VND",
  refundStatus: "PARTIALLY_REFUNDED",
  refundable: 300_000,
  refunded: 100_000,
  credited: 50_000,
  remaining: 150_000,
  records: [],
  payables: [payable()],
  credits: [
    {
      creditId: "c-1",
      code: "KT-000123",
      amount: 50_000,
      usedAmount: 0,
      refundedAmount: 0,
      remaining: 50_000,
      status: "OPEN",
      createdAt: "2026-12-12T03:00:00Z",
    },
  ],
  ...over,
});

function backend(routes: Record<string, () => unknown>) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions")
      return {
        data: {
          roles: ["CUSTOMER"],
          permissions: ["payment-refunds:READ", "sales-orders:UPDATE"],
          dataScope: "OWN",
        },
      };
    const route = routes[url];
    if (!route) throw new ApiError(404, "NOT_FOUND", url);
    return { data: route() };
  });
}

const choosePath = `/orders/me/${orderId}/payables/${PAYABLE_ID}/choice`;

async function chooseCredit() {
  await userEvent.click(await screen.findByRole("radio", { name: /Giữ làm khoản trừ/ }));
  await userEvent.click(screen.getByRole("button", { name: "Xác nhận lựa chọn" }));
  expect(screen.getByRole("status")).toHaveTextContent(/nhắn cho chúng tôi/);
  await userEvent.click(screen.getByRole("button", { name: "Xác nhận lựa chọn" }));
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("OrderRefundCard — 4 số và lựa chọn của khách (P8)", () => {
  it("hiện phải hoàn / đã hoàn / đã chuyển thành khoản trừ / còn phải hoàn và khoản trừ từ đơn", async () => {
    backend({ [`/refunds/me/orders/${orderId}`]: () => refund() });
    renderWithProviders(<OrderRefundCard order={order()} />);
    expect(await screen.findByText("Còn phải hoàn")).toBeInTheDocument();
    expect(screen.getByText("Bớt phần giao thiếu")).toBeInTheDocument();
    for (const [label, value] of [
      ["Phải hoàn", /300\.000/],
      ["Đã hoàn", /100\.000/],
      ["Đã chuyển thành khoản trừ", /50\.000/],
      ["Còn phải hoàn", /150\.000/],
    ] as const) {
      expect(screen.getByText(label).nextElementSibling).toHaveTextContent(value);
    }
    expect(screen.getByText("KT-000123")).toBeInTheDocument();
    expect(screen.getByText("Chưa chọn, mặc định là hoàn tiền.")).toBeInTheDocument();
    // TT-19: chỉ giữ được phần đơn còn phải hoàn (150.000 > 120.000 → 120.000).
    expect(screen.getByText(/Giữ 120\.000/)).toBeInTheDocument();
  });

  it("khách chọn giữ làm khoản trừ: hỏi lại rồi gửi đúng endpoint với version", async () => {
    backend({ [`/refunds/me/orders/${orderId}`]: () => refund() });
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: {
        orderId,
        currency: "VND",
        refundable: 300_000,
        refunded: 100_000,
        credited: 170_000,
        remaining: 30_000,
        payables: [payable({ choice: "CREDIT", creditCode: "KT-000124", canChooseCredit: false })],
        credits: [],
      },
    });
    renderWithProviders(<OrderRefundCard order={order()} />);
    await chooseCredit();
    await vi.waitFor(() =>
      expect(post).toHaveBeenCalledWith(choosePath, { choice: "CREDIT", version: 3 }),
    );
  });

  it("BE từ chối: câu tiếng Việt theo lý do, dưới đúng số vừa chọn", async () => {
    backend({ [`/refunds/me/orders/${orderId}`]: () => refund() });
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED", "en", undefined, "corr-1", {
        reason: "NOTHING_TO_REFUND",
      }),
    );
    renderWithProviders(<OrderRefundCard order={order()} />);
    await chooseCredit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Đơn không còn tiền phải hoàn cho Quý khách: đã hoàn xong hoặc đã giữ làm khoản trừ. (Mã tra cứu: corr-1)",
    );
  });

  it("đã giữ làm khoản trừ hay số không còn phải trả: không còn ô chọn", async () => {
    backend({
      [`/refunds/me/orders/${orderId}`]: () =>
        refund({
          payables: [
            payable({ choice: "CREDIT", creditCode: "KT-000123", creditedAmount: 50_000 }),
            payable({ payableId: "p-2", cancelled: true }),
          ],
        }),
    });
    renderWithProviders(<OrderRefundCard order={order()} />);
    expect(
      await screen.findByText(/Đã giữ 50\.000.*làm khoản trừ \(mã KT-000123\)/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
    // Số không còn phải trả (dữ liệu trước GT-43) không hiện.
    expect(screen.queryByText(/không còn phải trả cho Quý khách/)).toBeNull();
  });

  it("GT-44: phí giao lại được hủy mà khách đã trả là một số phải trả có nhãn riêng", async () => {
    backend({
      [`/refunds/me/orders/${orderId}`]: () =>
        refund({
          payables: [
            payable({
              sourceKind: "FEE_CANCELLED",
              sourceLabel: "FEE_CANCELLED",
              sourceId: "fee-1",
              failureCaseId: "case-1",
              amount: 50_000,
            }),
          ],
        }),
    });
    renderWithProviders(<OrderRefundCard order={order()} />);
    expect(await screen.findByText("Phí giao lại được hủy")).toBeInTheDocument();
  });
});
