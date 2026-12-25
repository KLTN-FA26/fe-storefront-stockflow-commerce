import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { beInstallment, beOrderInstallments } from "@/lib/installments/__tests__/fixtures";

import { OrderContractCard } from "../components/order-contract-card";
import { OrderHeaderActions } from "../components/order-header-actions";
import { contractDtoSchema, deliveryScheduleDtoSchema } from "../contract-schemas";

const orderId = "0c0e0000-0000-4000-8000-000000000001";
const contractId = "c0a70000-0000-4000-8000-000000000001";

/** The customer's copy as the BE sends it: no sentBy / signedBy / creditWarning, nulls left out. */
const beContract = {
  id: contractId,
  contractNumber: "HD-20260910-900001-1",
  orderId,
  orderNumber: "SO-20260910-900001",
  status: "SENT",
  seller: { name: "Công ty TNHH StockFlow", taxCode: "0312345678" },
  buyer: { name: "Khách hàng demo" },
  freeSampleRounds: 2,
  totals: { netAmount: 70500000, taxAmount: 5640000, totalAmount: 76140000, currency: "VND" },
  deliverySchedule: [
    {
      seq: 1,
      windowStart: "2026-12-09",
      windowEnd: "2026-12-11",
      value: 37260000,
      lines: [
        {
          orderLineId: "1a2b3c4d-0000-4000-8000-000000002329",
          sku: "LY-GIAY-DEMO-12OZ-XANH",
          cartons: 30,
          units: 30000,
        },
      ],
    },
    {
      seq: 2,
      windowStart: "2026-12-23",
      windowEnd: "2026-12-23",
      value: 37260000,
      lines: [
        {
          orderLineId: "1a2b3c4d-0000-4000-8000-000000002329",
          sku: "LY-GIAY-DEMO-12OZ-XANH",
          cartons: 30,
          units: 30000,
        },
      ],
    },
  ],
  paymentPlan: [
    { seq: 1, name: "Đặt cọc khi ký", milestone: "ON_SIGNING", percent: 30, amount: 22842000 },
    {
      seq: 2,
      name: "Trước giao đợt 1",
      milestone: "BEFORE_DELIVERY",
      amount: 26649000,
      deliveryBatchSeq: 1,
    },
    {
      seq: 3,
      name: "Sau giao đợt 2",
      milestone: "AFTER_DELIVERY",
      amount: 26649000,
      dueDays: 30,
      deliveryBatchSeq: 2,
    },
  ],
  sentAt: "2026-11-17T03:00:00Z",
  returnWindowDays: 7,
  version: 3,
};

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("OrderContractCard (WF-02 D3)", () => {
  it("parses the customer's contract with absent nulls", () => {
    const contract = contractDtoSchema.parse(beContract);
    expect(contract.signedOn).toBeUndefined();
    expect(contract.paymentPlan[2]).toMatchObject({ milestone: "AFTER_DELIVERY", dueDays: 30 });
  });

  it("shows number, status, delivery schedule, payment plan and totals", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: beContract });
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    expect(await screen.findByText("HD-20260910-900001-1")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/orders/me/${orderId}/contract`, expect.anything());
    expect(screen.getByText("Chờ Quý khách ký")).toBeInTheDocument();

    const schedule = screen.getByRole("list", { name: "Lịch giao" });
    expect(within(schedule).getAllByText("30 thùng (30.000 cái)")).toHaveLength(2);
    expect(within(schedule).getAllByText(/37\.260\.000/)).toHaveLength(2);

    const plan = screen.getByRole("list", { name: "Lịch thanh toán" });
    const rows = within(plan).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent(/^Đợt 1 · khi ký hợp đồng · 30%/);
    expect(within(plan).getByText(/22\.842\.000/)).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent(/^Đợt 2 · trước lần giao 1/);
    expect(rows[2]).toHaveTextContent(/^Đợt 3 · 30 ngày sau lần giao 2/);

    expect(screen.getByText("Giá trị hợp đồng").nextElementSibling).toHaveTextContent(
      /76\.140\.000/,
    );
    expect(screen.getByRole("link", { name: "Hỏi về hợp đồng này" })).toHaveAttribute(
      "href",
      `/chat/new?kind=CONTRACT&id=${contractId}`,
    );
  });

  it("shows standard numeric terms, overrides and the backend comparison badge", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        ...beContract,
        standardTerms: { penaltyPercent: 8, quantityTolerancePercent: 5, warrantyMonths: 6 },
        penaltyPercent: 0,
        nonStandardTerms: true,
        specialTerms: "Giao hàng tại kho khách hàng.",
      },
    });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText("Khác chuẩn")).toBeInTheDocument();
    expect(screen.getByText("Phạt vi phạm").nextElementSibling).toHaveTextContent("0%");
    expect(screen.getByText("Dung sai số lượng").nextElementSibling).toHaveTextContent("5%");
    expect(screen.getByText("Bảo hành").nextElementSibling).toHaveTextContent("6 tháng");
    expect(screen.getByText("Giao hàng tại kho khách hàng.")).toBeInTheDocument();
  });
  it("leaves unavailable default terms out of the portal copy", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { ...beContract, nonStandardTerms: false } });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await screen.findByText(beContract.contractNumber);
    expect(screen.queryByText("Khác chuẩn")).not.toBeInTheDocument();
    expect(screen.queryByText("Phạt vi phạm")).not.toBeInTheDocument();
    expect(screen.queryByText("Theo cấu hình hệ thống")).not.toBeInTheDocument();
  });
  it("shows changes requested and revision history without draft terms or signing actions", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data: url.endsWith("/revisions")
        ? [
            {
              revision: 1,
              changeRequestReason: "Điều chỉnh lịch giao hàng",
              documentAvailable: true,
            },
          ]
        : {
            ...beContract,
            status: "CHANGES_REQUESTED",
            revision: 2,
            deliverySchedule: [],
            paymentPlan: [],
          },
    }));
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText("Đã yêu cầu chỉnh sửa")).toBeInTheDocument();
    expect(
      await screen.findByText(/Lý do yêu cầu chỉnh sửa: Điều chỉnh lịch giao hàng/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tải phiên bản 1" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Lịch giao" })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Lịch thanh toán" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ký hợp đồng" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: `Tải hợp đồng ${beContract.contractNumber}` }),
    ).not.toBeInTheDocument();
  });

  it("says when there will be a contract while none was sent (404 SALES_CONTRACT_NOT_FOUND)", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Chưa có hợp đồng"),
    );
    renderWithProviders(<OrderContractCard orderId={orderId} orderStatus="PENDING_CONTRACT" />);

    expect(await screen.findByText(/^Chưa có hợp đồng\. Khi chúng tôi gửi/)).toBeInTheDocument();
    // Having none yet is no failure, and there is nothing to act on.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("promises no contract for an order cancelled before it had one", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Chưa có hợp đồng"),
    );
    renderWithProviders(<OrderContractCard orderId={orderId} orderStatus="CANCELLED" />);

    expect(await screen.findByText("Đơn đã hủy trước khi có hợp đồng.")).toBeInTheDocument();
    expect(screen.queryByText(/Khi chúng tôi gửi/)).not.toBeInTheDocument();
  });

  it("does not take a contract it could not read for one that was never sent", async () => {
    vi.spyOn(api, "get")
      .mockRejectedValueOnce(new ApiError(400, "UNSUPPORTED_PARAMETER", "bad id"))
      .mockResolvedValue({ data: beContract });
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được hợp đồng");
    expect(screen.queryByText(/^Chưa có hợp đồng/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText(beContract.contractNumber)).toBeInTheDocument();
  });

  it("downloads the document link the BE gives, opening no tab (no about:blank)", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) =>
      url.endsWith("/document")
        ? {
            data: {
              url: "https://files.example/contracts/HD.pdf",
              expiresAt: "2026-11-18T10:05:00Z",
            },
          }
        : { data: { ...beContract, status: "SIGNED", signedOn: "2026-11-18" } },
    );
    const open = vi.spyOn(window, "open");
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const user = userEvent.setup();
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    expect(await screen.findByText("Đã ký")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tải bản đã ký HD-20260910-900001-1" }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.href).toBe("https://files.example/contracts/HD.pdf");
    expect(anchor.target).toBe("");
    expect(open).not.toHaveBeenCalled();
  });
});

describe("OrderContractCard downloads (audit item 27)", () => {
  const link = { url: "https://files.example/c.pdf", expiresAt: "2026-11-18T10:05:00Z" };
  const setup = (contract: Record<string, unknown>) => {
    const get = vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data: url.endsWith("/document") ? link : contract,
    }));
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    return get;
  };
  const documentCalls = (get: ReturnType<typeof setup>) =>
    get.mock.calls.filter(([url]) => String(url).endsWith("/document"));

  it("hợp đồng đã ký có thêm nút Tải bản gửi ký gọi document?copy=sent", async () => {
    const get = setup({ ...beContract, status: "SIGNED", signedOn: "2026-11-18" });
    const user = userEvent.setup();
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    await user.click(await screen.findByRole("button", { name: /Tải bản gửi ký/ }));
    await waitFor(() => expect(documentCalls(get)).toHaveLength(1));
    expect(documentCalls(get)[0]).toEqual([
      `/orders/me/${orderId}/contract/document`,
      { params: { copy: "sent" } },
    ]);

    await user.click(screen.getByRole("button", { name: /Tải bản đã ký/ }));
    await waitFor(() => expect(documentCalls(get)).toHaveLength(2));
    expect(documentCalls(get)[1]?.[0]).toBe(`/orders/me/${orderId}/contract/document`);
    expect(documentCalls(get)[1]?.[1] ?? {}).toEqual({});
  });

  it("hợp đồng đã ký có liên kết phụ Bản gốc ký số gọi document?copy=original (BE #648)", async () => {
    const get = setup({ ...beContract, status: "SIGNED", signedOn: "2026-11-18" });
    const user = userEvent.setup();
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    await user.click(await screen.findByRole("button", { name: /^Bản gốc ký số/ }));
    await waitFor(() => expect(documentCalls(get)).toHaveLength(1));
    expect(documentCalls(get)[0]).toEqual([
      `/orders/me/${orderId}/contract/document`,
      { params: { copy: "original" } },
    ]);
    await waitFor(() => expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1));
  });

  it("Tải hợp đồng tải file ngay, không mở tab trống", async () => {
    const get = setup(beContract);
    const open = vi.spyOn(window, "open");
    const user = userEvent.setup();
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    await user.click(await screen.findByRole("button", { name: /Tải hợp đồng/ }));
    await waitFor(() => expect(documentCalls(get)).toHaveLength(1));
    const click = vi.mocked(HTMLAnchorElement.prototype.click);
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect((click.mock.contexts[0] as HTMLAnchorElement).href).toBe(link.url);
    expect(open).not.toHaveBeenCalled();
  });

  it("Tải hợp đồng bị từ chối thì báo lý do dưới nút và không tải gì", async () => {
    setup(beContract);
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url.endsWith("/document")) throw new ApiError(500, "SERVER_ERROR", "boom");
      return { data: beContract };
    });
    const user = userEvent.setup();
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    await user.click(await screen.findByRole("button", { name: /Tải hợp đồng/ }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
  });

  it("hợp đồng chưa ký chỉ có Tải hợp đồng", async () => {
    setup(beContract);
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    expect(await screen.findByRole("button", { name: /Tải hợp đồng/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tải bản/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Bản gốc ký số/ })).not.toBeInTheDocument();
  });
});

describe("OrderContractCard — signing and terms (SF-UX-24, SF-UX-36, L-9)", () => {
  it("keeps downloads and chat available when an older backend has no signing capabilities", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beContract });
    const { container } = renderWithProviders(<OrderContractCard orderId={orderId} />);

    expect(await screen.findByRole("button", { name: /Tải hợp đồng/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ký hợp đồng" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hỏi về hợp đồng này" })).toHaveAttribute(
      "href",
      `/chat/new?kind=CONTRACT&id=${contractId}`,
    );
    // Chat cards link to the section by this anchor.
    expect(container.querySelector("section#hop-dong")).not.toBeNull();
  });

  it("takes no more signing or changes once signed", async () => {
    const asked = { canSign: true, canRequestChanges: true };
    vi.spyOn(api, "get").mockResolvedValue({
      data: { ...beContract, ...asked, status: "SIGNED", signedOn: "2026-11-18" },
    });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText("Đã ký")).toBeInTheDocument();
    for (const name of ["Ký hợp đồng", "Yêu cầu sửa", "Tải lên bản đã ký"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("shows the free sample rounds, the complaint period and what a batch's value includes", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { ...beContract, returnWindowDays: 10 } });
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    expect((await screen.findByText("In mẫu miễn phí")).nextElementSibling).toHaveTextContent(
      "2 lần",
    );
    expect(screen.getByText("Thời hạn khiếu nại").nextElementSibling).toHaveTextContent(
      "10 ngày sau mỗi đợt giao",
    );
    // Said once, for every batch of the list.
    expect(screen.getByText("Giá trị từng đợt đã có thuế GTGT, chưa gồm phí.")).toBeInTheDocument();
  });
});

/**
 * The customer sees the delivery schedule in force (17 §5.2, BR-28): the window Sales moved to, a
 * from which one of the contract's and why, and nothing internal (no note, no
 * evidence, no staff). BE `GET /orders/me/{id}/delivery-batches`, customer view.
 */
describe("OrderContractCard — the window in force (kltn-docs 17 BR-28)", () => {
  const signed = { ...beContract, status: "SIGNED", signedOn: "2026-11-18" };
  const SCHEDULE_PATH = `/orders/me/${orderId}/delivery-batches`;
  const batch = (seq: number, window: [string, string], contractWindow: [string, string]) => ({
    batchId: `b0000000-0000-4000-8000-00000000000${seq}`,
    seq,
    contractWindowStart: contractWindow[0],
    contractWindowEnd: contractWindow[1],
    windowStart: window[0],
    windowEnd: window[1],
    state: "AWAITING_STOCK",
    late: false,
    lines: [],
  });
  /** Batch 1 as signed; batch 2 moved from 23/12 to 28/12 – 30/12 at the customer's request. */
  const movedSchedule = (reason = "CUSTOMER_REQUEST") => ({
    orderId,
    orderNumber: "SO-20260910-900001",
    contractNumber: "HD-20260910-900001-1",
    batches: [
      {
        ...batch(1, ["2026-12-09", "2026-12-11"], ["2026-12-09", "2026-12-11"]),
        windowChanges: [],
      },
      {
        ...batch(2, ["2026-12-28", "2026-12-30"], ["2026-12-23", "2026-12-23"]),
        windowChanges: [
          {
            id: "w-1",
            oldStart: "2026-12-23",
            oldEnd: "2026-12-23",
            newStart: "2026-12-28",
            newEnd: "2026-12-30",
            reason,
            changedAt: "2026-11-28T03:00:00Z",
          },
        ],
      },
    ],
  });
  const answer = (schedule: () => unknown) =>
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === SCHEDULE_PATH) {
        const data = schedule();
        if (data instanceof Error) throw data;
        return { data };
      }
      return { data: signed };
    });

  const scheduleList = () => screen.getByRole("list", { name: "Lịch giao" });

  it("asks for the schedule in force, and says of a moved window from when and why", async () => {
    const get = answer(() => movedSchedule());
    renderWithProviders(<OrderContractCard orderId={orderId} />);

    // A one-day window is a deadline (kế hoạch 2 §B): one day, not a range.
    const moved = await screen.findByText("Đã dời từ 23/12/2026 theo đề nghị của Quý khách");
    expect(get).toHaveBeenCalledWith(SCHEDULE_PATH, expect.anything());
    const items = within(scheduleList()).getAllByRole("listitem", { name: "" });
    const second = items.find((item) => /Đợt 2/.test(item.textContent ?? ""));
    expect(second).toBeDefined();
    expect(second).toHaveTextContent("28/12 – 30/12/2026");
    expect(second).toContainElement(moved);
    // The batch that did not move is as signed, with no mark
    const first = items.find((item) => /Đợt 1/.test(item.textContent ?? ""));
    expect(first).toHaveTextContent("09/12 – 11/12/2026");
    expect(first).not.toHaveTextContent("Đã dời");
  });

  it("says the seller was late when the reason is SELLER_DELAY", async () => {
    answer(() => movedSchedule("SELLER_DELAY"));
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText(/vì chúng tôi giao trễ so với lịch/)).toBeInTheDocument();
  });

  it("never shows the Sales note, the consent evidence or who moved it, even if the BE sent them", async () => {
    const schedule = movedSchedule();
    const change = schedule.batches[1]?.windowChanges[0] as Record<string, unknown>;
    Object.assign(change, {
      note: "Khách xin dời vì kẹt kho, đã chốt qua điện thoại",
      evidenceMessageId: "3f6c9a52-8a63-4f1c-9d3a-6f4f2a1b7c10",
      evidenceFileName: "xac-nhan-noi-bo.pdf",
      changedBy: "5b1c0a52-9d3e-4a54-8f1f-0d6f7b8a9c01",
      changedByName: "Nguyễn Hải Yến",
    });
    answer(() => schedule);
    const { container } = renderWithProviders(<OrderContractCard orderId={orderId} />);
    await screen.findByText(/^Đã dời/);
    for (const internal of [
      "kẹt kho",
      "3f6c9a52",
      "xac-nhan-noi-bo",
      "5b1c0a52",
      "Nguyễn Hải Yến",
    ]) {
      expect(container.textContent).not.toContain(internal);
    }
  });

  it("a batch never moved shows its window as signed, with no 'Đã dời'", async () => {
    answer(() => ({
      ...movedSchedule(),
      batches: movedSchedule().batches.map((b) => ({ ...b, windowChanges: [] })),
    }));
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await waitFor(() => expect(scheduleList()).toBeInTheDocument());
    expect(screen.queryByText(/^Đã dời/)).not.toBeInTheDocument();
  });

  it("keeps the contract's windows, with no error shown, while the schedule cannot be read", async () => {
    answer(() => new ApiError(500, "INTERNAL_ERROR", "Boom"));
    const { container } = renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText("HD-20260910-900001-1")).toBeInTheDocument();
    const second = within(scheduleList())
      .getAllByRole("listitem")
      .find((item) => /Đợt 2/.test(item.textContent ?? ""));
    expect(second).toHaveTextContent("23/12/2026");
    expect(screen.queryByText(/^Đã dời/)).not.toBeInTheDocument();
    expect(container.textContent).not.toContain("Boom");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

/**
 * E-SF1 (HOP-DONG-API-2 §E2, BS2/BS3): each batch shows its state, the day it was delivered and the
 * installments tied to it; those tied to no batch stand once in the payment schedule beside it; the
 * cartons the warehouse holds never reach the customer (QUYET-DINH C5).
 */
describe("OrderContractCard — trạng thái đợt giao và thanh toán theo đợt (E-SF1)", () => {
  const signed = { ...beContract, status: "SIGNED", signedOn: "2026-11-18" };
  const SCHEDULE_PATH = `/orders/me/${orderId}/delivery-batches`;
  const INSTALLMENTS_PATH = `/installments/me/orders/${orderId}`;
  const BATCH_1 = "b0000000-0000-4000-8000-000000000001";
  const BATCH_2 = "b0000000-0000-4000-8000-000000000002";
  const LINE_ID = "1a2b3c4d-0000-4000-8000-000000002329";

  /** Batch 1 delivered on 10/12/2026 (VN time). */
  const view = (over: Record<string, unknown> = {}) => ({
    batchId: BATCH_1,
    seq: 1,
    contractWindowStart: "2026-12-09",
    contractWindowEnd: "2026-12-11",
    windowStart: "2026-12-09",
    windowEnd: "2026-12-11",
    state: "DELIVERED",
    late: false,
    deliveredAt: "2026-12-10T03:00:00Z",
    releasedAt: "2026-12-08T03:00:00Z",
    lines: [{ orderLineId: LINE_ID, sku: "LY-GIAY-DEMO-12OZ-XANH", cartons: 30 }],
    windowChanges: [],
    ...over,
  });
  const schedule = (batches: unknown[]) => ({
    orderId,
    orderNumber: "SO-20260910-900001",
    contractNumber: "HD-20260910-900001-1",
    batches,
  });
  /** Batch 1 delivered, batch 2 still waiting for its goods. */
  const twoBatches = () =>
    schedule([
      view(),
      view({
        batchId: BATCH_2,
        seq: 2,
        contractWindowStart: "2026-12-23",
        contractWindowEnd: "2026-12-23",
        windowStart: "2026-12-23",
        windowEnd: "2026-12-23",
        state: "AWAITING_STOCK",
        deliveredAt: undefined,
        releasedAt: undefined,
      }),
    ]);

  /** Deposit (no batch, paid), before batch 2 (owing), after batch 1 (due 09/01/2027), an address fee. */
  const installments = () =>
    beOrderInstallments({
      orderId,
      installments: [
        beInstallment({
          orderId,
          name: "Đặt cọc khi ký",
          amount: 22_842_000,
          paidAmount: 22_842_000,
        }),
        beInstallment({
          orderId,
          installmentId: "6c7d8e9f-0000-4000-8000-000000000002",
          seq: 2,
          name: "Trước giao đợt 2",
          milestone: "BEFORE_DELIVERY",
          deliveryBatchSeq: 2,
          deliveryBatchId: BATCH_2,
          amount: 26_649_000,
          paidAmount: 0,
          outstanding: 26_649_000,
          status: "NOT_DUE",
          reachedAt: undefined,
          dueDate: undefined,
          paidAt: undefined,
        }),
        beInstallment({
          orderId,
          installmentId: "6c7d8e9f-0000-4000-8000-000000000003",
          seq: 3,
          name: "Sau giao đợt 1",
          milestone: "AFTER_DELIVERY",
          deliveryBatchSeq: 1,
          deliveryBatchId: BATCH_1,
          deliveryBatchDeliveredAt: "2026-12-10T03:00:00Z",
          amount: 26_649_000,
          paidAmount: 0,
          outstanding: 26_649_000,
          status: "DUE",
          dueDate: "2027-01-09",
          paidAt: undefined,
        }),
        beInstallment({
          orderId,
          installmentId: "6c7d8e9f-0000-4000-8000-000000000021",
          seq: 21,
          name: "Address change fee",
          milestone: "ADDRESS_CHANGE_FEE",
          amount: 1_100_000,
          paidAmount: 0,
          outstanding: 1_100_000,
          status: "DUE",
          dueDate: "2026-11-28",
          paidAt: undefined,
        }),
      ],
    });

  const answer = (data: { schedule?: () => unknown; installments?: () => unknown } = {}) =>
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === SCHEDULE_PATH) return { data: (data.schedule ?? twoBatches)() };
      if (url === INSTALLMENTS_PATH) return { data: (data.installments ?? installments)() };
      return { data: signed };
    });

  /** One batch: its number stands alone, where an installment's is followed by its name. */
  const batchItem = (seq: number) =>
    within(screen.getByRole("list", { name: "Lịch giao" }))
      .getByText(`Đợt ${seq}`)
      .closest("li")!;
  const delivered = () => screen.findByText("Đã giao ngày 10/12/2026");

  it("schema nhận state, late, deliveredAt của đợt giao", () => {
    const parsed = deliveryScheduleDtoSchema.parse(
      schedule([view({ state: "IN_DELIVERY", late: true, deliveredAt: undefined })]),
    );
    expect(parsed.batches[0]).toMatchObject({ batchId: BATCH_1, state: "IN_DELIVERY", late: true });
    expect(deliveryScheduleDtoSchema.parse(schedule([view()])).batches[0]?.deliveredAt).toBe(
      "2026-12-10T03:00:00Z",
    );
  });

  it("schema bỏ qua trạng thái lạ (UNKNOWN), lịch giao cũ không có state vẫn đọc được", () => {
    const unknown = deliveryScheduleDtoSchema.parse(schedule([view({ state: "ON_THE_MOON" })]));
    expect(unknown.batches[0]?.state).toBe("UNKNOWN");
    const older = deliveryScheduleDtoSchema.parse(
      schedule([
        view({ state: undefined, late: undefined, deliveredAt: undefined, batchId: undefined }),
      ]),
    );
    expect(older.batches[0]?.state).toBeUndefined();
  });

  it("không bao giờ đọc hay hiện số thùng đang giữ (heldCartons), kể cả khi BE lỡ gửi", async () => {
    const leaky = () =>
      schedule([
        view({
          heldCartons: 17,
          lines: [{ orderLineId: LINE_ID, cartons: 30, heldCartons: 17 }],
        }),
      ]);
    expect(JSON.stringify(deliveryScheduleDtoSchema.parse(leaky()))).not.toContain("heldCartons");
    answer({ schedule: leaky });
    const { container } = renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await delivered()).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/17|đang giữ/i);
  });

  it("mỗi đợt có nhãn trạng thái và ngày đã giao", async () => {
    answer();
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await delivered();
    expect(within(batchItem(1)).getByText("Đã giao")).toHaveAttribute("data-tone", "positive");
    expect(batchItem(1)).toHaveTextContent("Đã giao ngày 10/12/2026");
    // One simply still to come has its days and no word: it may not even be paid for yet.
    expect(within(batchItem(2)).queryByText("Đang chuẩn bị")).toBeNull();
    expect(batchItem(2)).not.toHaveTextContent("Đã giao ngày");
  });

  it("đợt trễ lịch chưa giao: nhãn trạng thái chuyển sang tông cảnh báo", async () => {
    answer({
      schedule: () => schedule([view({ state: "READY", late: true, deliveredAt: undefined })]),
    });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText("Sẵn sàng giao")).toHaveAttribute("data-tone", "warning");
  });

  it("trạng thái lạ hiện Đang cập nhật, không hiện mã thô", async () => {
    answer({ schedule: () => schedule([view({ state: "ON_THE_MOON", deliveredAt: undefined })]) });
    const { container } = renderWithProviders(<OrderContractCard orderId={orderId} />);
    expect(await screen.findByText("Đang cập nhật")).toBeInTheDocument();
    expect(container.textContent).not.toContain("ON_THE_MOON");
  });

  it("đợt chưa giao: khoản trả trước khi nhận đợt này hiện số còn phải trả", async () => {
    answer();
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await delivered();
    expect(batchItem(2)).toHaveTextContent(
      /Đợt 2 · Trước giao đợt 2 · trả trước khi nhận đợt này: còn 26\.649\.000/,
    );
  });

  it("khoản trả trước đã thanh toán đủ thì ghi đã trả", async () => {
    answer({
      installments: () => {
        const plan = installments();
        Object.assign(plan.installments[1] as Record<string, unknown>, {
          paidAmount: 26_649_000,
          outstanding: 0,
          status: "PAID",
        });
        return plan;
      },
    });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await delivered();
    await waitFor(() =>
      expect(batchItem(2)).toHaveTextContent("trả trước khi nhận đợt này: đã trả"),
    );
  });

  it("đợt đã giao: khoản trả sau khi nhận hiện hạn ngày, và mỗi khoản chỉ nằm dưới đợt của nó", async () => {
    answer();
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await delivered();
    await waitFor(() =>
      expect(batchItem(1)).toHaveTextContent(
        "Đợt 3 · Sau giao đợt 1 · trả sau khi nhận: hạn ngày 09/01/2027",
      ),
    );
    expect(batchItem(1)).not.toHaveTextContent("trả trước khi nhận");
    expect(batchItem(2)).not.toHaveTextContent("trả sau khi nhận");
  });

  it("khoản không gắn đợt giao nằm một lần trong lịch thanh toán, kể cả phụ phí đổi địa điểm giao", async () => {
    answer();
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    const fee = await screen.findByText("Phụ phí đổi địa điểm giao");
    const plan = within(screen.getByRole("list", { name: "Lịch thanh toán" }));
    const rows = plan.getAllByRole("listitem");
    // The three installments the contract lists, then the fee opened since it was signed.
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent(/^Đợt 1 · khi ký hợp đồng/);
    expect(within(rows[0]!).getByText("Đã thanh toán")).toHaveAttribute("data-tone", "positive");
    expect(rows[3]).toBe(fee.closest("li"));
    expect(rows[3]).toHaveTextContent(/1\.100\.000/);
    expect(rows[3]).toHaveTextContent(/hạn ngày 28\/11\/2026/);
    const deliveries = within(screen.getByRole("list", { name: "Lịch giao" }));
    expect(deliveries.queryByText(/Đặt cọc khi ký|Phụ phí/)).toBeNull();
  });

  it("BE cũ chưa có deliveryBatchId: khoản vẫn nằm đúng đợt theo số đợt", async () => {
    answer({
      installments: () => {
        const plan = installments();
        for (const installment of plan.installments as Record<string, unknown>[]) {
          delete installment.deliveryBatchId;
        }
        return plan;
      },
    });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await delivered();
    await waitFor(() => expect(batchItem(2)).toHaveTextContent("trả trước khi nhận đợt này: còn"));
    expect(batchItem(1)).toHaveTextContent("trả sau khi nhận: hạn ngày 09/01/2027");
  });

  it("lịch giao của BE cũ (không có state) không hiện nhãn trạng thái", async () => {
    answer({
      schedule: () =>
        schedule([view({ state: undefined, late: undefined, deliveredAt: undefined })]),
    });
    renderWithProviders(<OrderContractCard orderId={orderId} />);
    await screen.findByText("HD-20260910-900001-1");
    await waitFor(() => expect(batchItem(1)).toHaveTextContent("trả sau khi nhận"));
    expect(within(batchItem(1)).queryByText("Đã giao")).toBeNull();
    expect(within(batchItem(1)).queryByText("Đang chuẩn bị")).toBeNull();
  });
});

describe("ordering the same goods again (WF-02 D4, SF-UX-35)", () => {
  it("opens the reorder page of a delivered order", () => {
    render(
      <OrderHeaderActions
        returnHref={null}
        order={{
          orderId,
          orderNumber: "SO-20260910-900001",
          status: "DELIVERED",
          statusGroup: "DELIVERED",
        }}
      />,
    );
    expect(screen.getByRole("link", { name: /Đặt lại đơn SO-20260910-900001/ })).toHaveAttribute(
      "href",
      `/account/orders/${orderId}/reorder`,
    );
  });

  it("is not offered before the goods arrived", () => {
    render(
      <OrderHeaderActions
        returnHref={null}
        order={{
          orderId,
          orderNumber: "SO-20260910-900001",
          status: "PENDING_CONTRACT",
          statusGroup: "AWAITING_CONTRACT",
        }}
      />,
    );
    // Only what one may do at any time.
    expect(screen.getAllByRole("link").map(({ textContent }) => textContent)).toEqual([
      "Nhắn về đơn này",
    ]);
  });
});
