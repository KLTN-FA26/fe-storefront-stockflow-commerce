/**
 * The customer's copy of an order's sales contract, mirroring BE CustomerSalesContractController
 * (GET /orders/me/{orderId}/contract, /document) and the CONTRACT chat card payload (plan Phụ lục
 * A.2, B.7.4):
 *  - another customer's order answers 404 NOT_FOUND; an order with no contract sent (none, or a
 *    draft) answers 404 SALES_CONTRACT_NOT_FOUND;
 *  - the customer's copy names no back-office actor and never carries `creditWarning`;
 *  - /document links the signed file once signed, else the PDF as sent.
 * Seeded: SENT on the order awaiting its contract (DS-02a: 2 delivery batches of 30 cartons, 3
 * installments), and SIGNED on every order past signing, whose plan is the installments that order
 * already has (installments.ts).
 * NON_NULL serialisation: absent optional fields are omitted, never sent as null.
 */

import { mockContractNumber, mockInstallmentId, mockInstallmentsOf } from "./installments";
import type { MockOrder, MockOrderAmendment, MockResult } from "./orders";

const ok = (data: unknown): MockResult => ({
  status: 200,
  data: { success: true, data, timestamp: new Date().toISOString() },
});

const fail = (
  status: number,
  errorCode: string,
  message: string,
  details?: Record<string, unknown>,
): MockResult => ({
  status,
  data: {
    success: false,
    errorCode,
    message,
    ...(details ? { details } : {}),
    correlationId: `mock-contract-${Date.now()}`,
    timestamp: new Date().toISOString(),
  },
});

export interface MockContractBatch {
  seq: number;
  windowStart?: string;
  windowEnd?: string;
  value: number;
  lines: Array<{
    orderLineId: string;
    sku: string;
    cartons: number;
    units: number;
    designName?: string;
    previewUrl?: string;
  }>;
}

export interface MockContractInstallment {
  seq: number;
  name: string;
  milestone: "ON_SIGNING" | "BEFORE_DELIVERY" | "AFTER_DELIVERY";
  percent?: number;
  amount: number;
  dueDays?: number;
  deliveryBatchSeq?: number;
}

/** SalesContracts.ContractView, the customer's copy. */
export interface MockContract {
  id: string;
  contractNumber: string;
  orderId: string;
  orderNumber: string;
  status:
    | "DRAFT"
    | "CHANGES_REQUESTED"
    | "SENT"
    | "CUSTOMER_SIGNED"
    | "SIGNED"
    | "COMPLETED"
    | "CANCELLED";
  seller: { name: string; taxCode?: string; address?: string; representative?: string };
  buyer: { name: string; taxCode?: string; address?: string; representative?: string };
  freeSampleRounds: number;
  totals: { netAmount: number; taxAmount: number; totalAmount: number; currency: "VND" };
  deliverySchedule: MockContractBatch[];
  paymentPlan: MockContractInstallment[];
  sentAt?: string;
  signedOn?: string;
  signedFileName?: string;
  signedAt?: string;
  returnWindowDays?: number;
  /** BE 81214e74: a delivery window in force differs from the one signed. */
  appendixAvailable: boolean;
  version: number;
  revision?: number;
  signBy?: string;
  mergeAskPending?: boolean;
  supplementInPreparation?: boolean;
  canSign?: boolean;
  canRequestChanges?: boolean;
  verificationCode?: string;
  customerSignedAt?: string;
  specialTerms?: string;
  penaltyPercent?: number;
  quantityTolerancePercent?: number;
  warrantyMonths?: number;
  nonStandardTerms?: boolean;
  termsReview?: string;
  customerSignature?: {
    method: string;
    signerName: string;
    signerTitle: string;
    email?: string;
    signedAt: string;
    otpVerified?: boolean;
    inspection?: {
      kind: "SCAN";
      valid: boolean;
      coversWholeDocument: false;
      matchesSentDocument: false;
      chainChecked: false;
      signers: [];
      reason: "NO_DIGITAL_SIGNATURE";
    };
  };
  companySignature?: {
    signerName: string;
    signerTitle: string;
    signedAt: string;
    testCertificate: boolean;
  };
  /**
   * §6.4: a supplementary quote of the order still open; signing is off while it is. BE
   * SalesContracts.OpenSupplement: no `status` (only the order's copy carries one).
   */
  openSupplement?: {
    quoteId: string;
    quoteNumber: string;
    visibleToCustomer: boolean;
  };
  /** §6.4: the supplement whose application reopened the contract; the customer reads CHANGES_REQUESTED. */
  revisingFor?: {
    supplementQuoteId: string;
    supplementNumber: string;
    revision: number;
    appliedAt: string;
  };
}

/**
 * A contract reopened by an accepted supplement, as the customer reads it (BE customer view of a reopened
 * draft): CHANGES_REQUESTED at the amendment's revision, with no schedule or plan until Sales send it again.
 */
export function mockRevisingContract(
  contract: Pick<MockContract, "id" | "contractNumber" | "orderId" | "orderNumber" | "totals">,
  amendment: MockOrderAmendment,
): MockContract {
  return {
    id: contract.id,
    contractNumber: contract.contractNumber,
    orderId: contract.orderId,
    orderNumber: contract.orderNumber,
    totals: contract.totals,
    status: "CHANGES_REQUESTED",
    revision: amendment.contractRevision,
    seller: SELLER,
    buyer: BUYER,
    freeSampleRounds: 2,
    deliverySchedule: [],
    paymentPlan: [],
    canSign: false,
    canRequestChanges: false,
    appendixAvailable: false,
    version: amendment.contractRevision + 3,
    revisingFor: {
      supplementQuoteId: amendment.supplementQuoteId,
      supplementNumber: amendment.supplementNumber,
      revision: amendment.contractRevision,
      appliedAt: amendment.appliedAt,
    },
  };
}

const SELLER = {
  name: "Công ty TNHH StockFlow",
  taxCode: "0312345678",
  address: "12 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh",
  representative: "Trần Minh Quân",
};
const BUYER = {
  name: "Công ty TNHH Cà Phê Sáng",
  taxCode: "0398765432",
  address: "45 Lê Lợi, Phường Bến Thành, TP. Hồ Chí Minh",
  representative: "Nguyễn Hoài Nam",
};

const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The goods of an order's line as its contract names them. */
const contractGoods = (line: MockOrder["lines"][number]) => ({
  orderLineId: line.lineId,
  sku: line.sku,
  ...(line.designName ? { designName: line.designName } : {}),
  ...(line.previewUrl ? { previewUrl: line.previewUrl } : {}),
  ...(line.productName ? { productName: line.productName } : {}),
  ...(line.variantName ? { variantName: line.variantName } : {}),
});

/**
 * DS-02a's contract (plan §3 step 7, 9): the order's goods in two equal batches, a 30 % deposit on signing,
 * before-delivery tied to batch 1, 30 days after delivery tied to batch 2.
 */
export function mockSentContract(order: MockOrder, now: Date): MockContract {
  const half = order.lines.reduce((sum, line) => sum + line.lineTotal, 0) / 2;
  const batchValue = half + Math.round(half * 0.08);
  const batch = (seq: number, fromDays: number): MockContractBatch => ({
    seq,
    windowStart: isoDay(now.getTime() + fromDays * DAY),
    windowEnd: isoDay(now.getTime() + (fromDays + 2) * DAY),
    value: batchValue,
    lines: order.lines.map((line) => ({
      ...contractGoods(line),
      cartons: (line.cartons ?? 0) / 2,
      units: line.quantity / 2,
    })),
  });
  const total = order.totalAmount;
  const deposit = Math.round(total * 0.3);
  const rest = total - deposit;
  return {
    id: `c0a7${order.orderId.slice(4)}`,
    contractNumber: mockContractNumber(order),
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    status: "SENT",
    revision: 1,
    signBy: isoDay(now.getTime() + 7 * DAY),
    canSign: true,
    canRequestChanges: true,
    seller: SELLER,
    buyer: BUYER,
    freeSampleRounds: 2,
    totals: {
      netAmount: order.netAmount ?? total,
      taxAmount: order.taxAmount ?? 0,
      totalAmount: total,
      currency: "VND",
    },
    deliverySchedule: [batch(1, 21), batch(2, 35)],
    paymentPlan: [
      { seq: 1, name: "Đặt cọc khi ký", milestone: "ON_SIGNING", percent: 30, amount: deposit },
      {
        seq: 2,
        name: "Thanh toán trước giao đợt 1",
        milestone: "BEFORE_DELIVERY",
        percent: 35,
        amount: Math.round(rest / 2),
        deliveryBatchSeq: 1,
      },
      {
        seq: 3,
        name: "Thanh toán sau giao đợt 2",
        milestone: "AFTER_DELIVERY",
        percent: 35,
        amount: rest - Math.round(rest / 2),
        dueDays: 30,
        deliveryBatchSeq: 2,
      },
    ],
    sentAt: new Date(now.getTime() - DAY).toISOString(),
    returnWindowDays: 7,
    appendixAvailable: false,
    nonStandardTerms: false,
    termsReview: "NONE",
    version: 3,
  };
}

/** The letters of a verification code (BE: no 0/O, 1/I/L). */
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const codeOf = (orderId: string) => {
  const n = Number.parseInt(orderId.slice(-4), 16);
  return Array.from({ length: 12 }, (_, i) => CODE_LETTERS[(n * (i + 3) + i) % 31]).join("");
};

/** The order whose signed contract the tests of the signature page read by its id and code. */
const DEMO_SIGNED = {
  id: "c0a70000-0000-4000-8000-000000000002",
  revision: 2,
  verificationCode: "ABCDEFGHJKMN",
};

/** A signed contract whose plan is the installments the order already has (installments.ts). */
export function mockSignedContract(order: MockOrder, demo = true): MockContract {
  const installments = mockInstallmentsOf(order) ?? [];
  const tax = order.taxAmount ?? Math.round(order.totalAmount - order.totalAmount / 1.08);
  const signedAt = order.placedAt;
  const countersignedAt = new Date(Date.parse(signedAt) + 42 * 60_000).toISOString();
  return {
    ...(demo
      ? DEMO_SIGNED
      : {
          id: mockInstallmentId(order.orderId, 0),
          revision: 1,
          verificationCode: codeOf(order.orderId),
        }),
    contractNumber: mockContractNumber(order),
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    status: order.status === "COMPLETED" ? "COMPLETED" : "SIGNED",
    customerSignedAt: signedAt,
    customerSignature: {
      method: "OTP",
      signerName: "Nguyễn Hoài Nam",
      signerTitle: "Giám đốc",
      signedAt,
      otpVerified: true,
    },
    companySignature: {
      signerName: "Trần Minh Quân",
      signerTitle: "Giám đốc",
      signedAt: countersignedAt,
      testCertificate: true,
    },
    seller: SELLER,
    buyer: BUYER,
    freeSampleRounds: 2,
    totals: {
      netAmount: order.totalAmount - tax,
      taxAmount: tax,
      totalAmount: order.totalAmount,
      currency: "VND",
    },
    deliverySchedule: [
      {
        seq: 1,
        windowStart: isoDay(Date.parse(order.placedAt) + 14 * DAY),
        windowEnd: isoDay(Date.parse(order.placedAt) + 16 * DAY),
        value: order.totalAmount,
        lines: order.lines.map((line) => ({
          ...contractGoods(line),
          cartons: line.cartons ?? line.quantity,
          units: line.quantity,
        })),
      },
    ],
    paymentPlan: installments.map((installment) => ({
      seq: installment.seq,
      name: installment.name,
      milestone: installment.milestone,
      amount: installment.amount,
      ...(installment.dueDays !== undefined ? { dueDays: installment.dueDays } : {}),
    })),
    sentAt: new Date(Date.parse(order.placedAt) - DAY).toISOString(),
    signedOn: signedAt.slice(0, 10),
    signedFileName: `${mockContractNumber(order)}-da-ky.pdf`,
    signedAt,
    returnWindowDays: 7,
    // The mock moves no delivery window after signing, so no signed mock contract has an appendix.
    appendixAvailable: false,
    nonStandardTerms: false,
    termsReview: "NONE",
    version: 5,
  };
}

/** Where a batch stands (BE BatchState), by where its order does: a seeded order leaves as a whole. */
const BATCH_STATE: Partial<Record<MockOrder["status"], string>> = {
  READY_TO_FULFILL: "READY",
  IN_FULFILMENT: "READY",
  SHIPPED: "IN_DELIVERY",
  DELIVERED: "DELIVERED",
  COMPLETED: "DELIVERED",
  RETURNED: "DELIVERED",
};

/**
 * Where the order's PDF lives: the signed file once signed, else the contract as sent; `?copy=sent`
 * asks for the PDF as sent even once signed (BE SalesContractService.customerDocument).
 */
/**
 * A batch's id as the BE sends it, a UUID (what an installment's `deliveryBatchId` would name): the
 * order's id with its fourth group swapped for the batch number, so it is stable and unique per order.
 */
const mockBatchId = (orderId: string, seq: number) =>
  `${orderId.slice(0, 19)}b${seq.toString(16).padStart(3, "0")}${orderId.slice(23)}`;

const documentUrl = (contract: MockContract, copy?: string) =>
  contract.signedFileName && copy !== "sent"
    ? `https://files.example/contracts/${encodeURIComponent(contract.signedFileName)}`
    : `https://files.example/contracts/${contract.contractNumber}.pdf`;

export function createMockContractBook(
  customerId: string,
  orderOf: (orderId: string) => Readonly<MockOrder> | undefined,
  seed: MockContract[],
) {
  const contracts = seed.map((contract) => structuredClone(contract));
  const otps = new Map<
    string,
    { expires: number; resend: number; attempts: number; count: number; hour: number }
  >();
  const revisions = new Map<
    string,
    Array<{
      revision: number;
      sentAt?: string;
      changeRequestReason?: string;
      changeRequestedAt?: string;
      documentAvailable: boolean;
      /** BE RevisionView: CUSTOMER_REQUEST or SUPPLEMENT once the revision ended. */
      changeCause?: "CUSTOMER_REQUEST" | "SUPPLEMENT";
      supplementNumber?: string | null;
    }>
  >();
  const own = (orderId: string) => {
    const order = orderOf(orderId.toLowerCase());
    return order && order.customerId === customerId ? order : undefined;
  };
  /** The contract the customer may read: sent, signed or completed (BE sentContract). */
  const sent = (orderId: string) =>
    contracts.find(
      (c) =>
        c.orderId === orderId.toLowerCase() && c.status !== "DRAFT" && c.status !== "CANCELLED",
    );
  const refusal = (orderId: string) => {
    const order = own(orderId);
    if (!order) return fail(404, "NOT_FOUND", `Không tìm thấy đơn hàng ${orderId}.`);
    return fail(
      404,
      "SALES_CONTRACT_NOT_FOUND",
      `Đơn ${order.orderNumber} chưa có hợp đồng được gửi.`,
    );
  };

  /**
   * BE requireNoOpenSupplementForCustomer (audit round 2 Q3): a supplement Sales still prepare (not
   * sent, so not the customer's to see) refuses signing without naming it. A sent one is left to the
   * page, which already offers no signing while it is open (the seed's sent contract has one).
   */
  const supplementBlock = (contract: MockContract): MockResult | null =>
    contract.mergeAskPending
      ? fail(
          409,
          "CONTRACT_MERGE_ASK_PENDING",
          "Yêu cầu thêm hàng vào đơn này (báo giá QT-20260905-9001) của quý khách đang chờ công ty xử lý. Quý khách ký hợp đồng được sau khi nhân viên kinh doanh trả lời yêu cầu.",
          { count: 1, quoteNumber: "QT-20260905-9001" },
        )
      : contract.supplementInPreparation
        ? fail(
            409,
            "CONTRACT_SUPPLEMENT_IN_PREPARATION",
            "Công ty đang điều chỉnh đơn, bạn sẽ ký sau",
          )
        : contract.openSupplement && !contract.openSupplement.visibleToCustomer
          ? fail(
              409,
              "CONTRACT_SUPPLEMENT_IN_PREPARATION",
              "Công ty đang chuẩn bị điều chỉnh cho đơn này: hợp đồng sẽ ký được khi điều chỉnh xong",
            )
          : null;
  /** The customer's copy: a supplement not sent yet is not theirs to see (BE OrderSupplementViews). */
  const customerCopy = (contract: MockContract): MockContract => {
    if (!contract.openSupplement || contract.openSupplement.visibleToCustomer)
      return {
        ...contract,
        mergeAskPending: contract.mergeAskPending ?? false,
        supplementInPreparation: contract.supplementInPreparation ?? false,
        canSign:
          contract.canSign === true &&
          !contract.mergeAskPending &&
          !contract.supplementInPreparation,
      };
    const copy = { ...contract };
    delete copy.openSupplement;
    copy.mergeAskPending = contract.mergeAskPending ?? false;
    copy.supplementInPreparation = true;
    copy.canSign = false;
    return copy;
  };

  return {
    otp(orderId: string): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return refusal(orderId);
      if (contract.status !== "SENT") return fail(409, "CONTRACT_NOT_SIGNABLE", "Không thể ký");
      const blocked = supplementBlock(contract);
      if (blocked) return blocked;
      if (contract.signBy && contract.signBy < isoDay(Date.now() + 7 * 3_600_000))
        return fail(409, "CONTRACT_SIGN_DEADLINE_PASSED", "Quá hạn");
      const now = Date.now();
      const previous = otps.get(orderId);
      if (
        previous &&
        (previous.resend > now || (previous.hour > now - 3_600_000 && previous.count >= 5))
      )
        return fail(429, "CONTRACT_OTP_TOO_MANY", "Vui lòng chờ");
      otps.set(orderId, {
        expires: now + 600_000,
        resend: now + 60_000,
        attempts: 5,
        count: previous && previous.hour > now - 3_600_000 ? previous.count + 1 : 1,
        hour: previous?.hour ?? now,
      });
      return ok({
        sentTo: "k***@example.vn",
        expiresAt: new Date(now + 600_000).toISOString(),
        resendAfter: new Date(now + 60_000).toISOString(),
      });
    },
    customerSign(
      orderId: string,
      input: {
        version: number;
        otp?: string;
        consent?: boolean;
        signerName: string;
        signerTitle: string;
      },
      upload = false,
    ): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return refusal(orderId);
      if (contract.version !== input.version)
        return fail(409, "OPTIMISTIC_LOCK", "Hợp đồng đã thay đổi");
      if (contract.status !== "SENT") return fail(409, "CONTRACT_NOT_SIGNABLE", "Không thể ký");
      const blocked = supplementBlock(contract);
      if (blocked) return blocked;
      if (contract.signBy && contract.signBy < isoDay(Date.now() + 7 * 3_600_000))
        return fail(409, "CONTRACT_SIGN_DEADLINE_PASSED", "Quá hạn");
      if (
        !input.signerName.trim() ||
        !input.signerTitle.trim() ||
        input.signerName.length > 200 ||
        input.signerTitle.length > 200
      )
        return fail(400, "VALIDATION_FAILED", "Kiểm tra người ký");
      if (!upload) {
        const otp = otps.get(orderId);
        if (!otp || otp.expires <= Date.now() || otp.attempts <= 0)
          return fail(422, "CONTRACT_OTP_EXPIRED", "Mã hết hạn");
        if (input.otp !== "123456") {
          otp.attempts -= 1;
          const result = fail(422, "CONTRACT_OTP_INVALID", "Mã sai");
          return {
            ...result,
            data: {
              success: false,
              errorCode: "CONTRACT_OTP_INVALID",
              details: { attemptsLeft: otp.attempts },
            },
          };
        }
        if (!input.consent) return fail(400, "VALIDATION_FAILED", "Cần đồng ý ký");
      }
      contract.status = "CUSTOMER_SIGNED";
      contract.version += 1;
      contract.canSign = false;
      contract.canRequestChanges = false;
      contract.customerSignedAt = new Date().toISOString();
      contract.customerSignature = {
        method: upload ? "UPLOAD" : "OTP",
        signerName: input.signerName,
        signerTitle: input.signerTitle,
        email: "khach@example.vn",
        signedAt: contract.customerSignedAt,
        otpVerified: !upload,
        ...(upload
          ? {
              inspection: {
                kind: "SCAN",
                valid: false,
                coversWholeDocument: false,
                matchesSentDocument: false,
                chainChecked: false,
                signers: [],
                reason: "NO_DIGITAL_SIGNATURE",
              } as const,
            }
          : {}),
      };
      otps.delete(orderId);
      return ok(contract);
    },
    changeRequest(orderId: string, version: number, reason: string): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return refusal(orderId);
      if (contract.version !== version) return fail(409, "OPTIMISTIC_LOCK", "Hợp đồng đã thay đổi");
      if (contract.status !== "SENT")
        return fail(409, "SALES_CONTRACT_STATUS_INVALID", "Không thể sửa");
      if (reason.trim().length < 10 || reason.length > 2000)
        return fail(400, "VALIDATION_FAILED", "Lý do không hợp lệ");
      revisions.set(orderId, [
        ...(revisions.get(orderId) ?? []),
        {
          revision: contract.revision ?? 1,
          ...(contract.sentAt ? { sentAt: contract.sentAt } : {}),
          changeRequestReason: reason,
          changeRequestedAt: new Date().toISOString(),
          documentAvailable: true,
          changeCause: "CUSTOMER_REQUEST",
          supplementNumber: null,
        },
      ]);
      contract.revision = (contract.revision ?? 1) + 1;
      contract.version += 1;
      contract.status = "CHANGES_REQUESTED";
      contract.deliverySchedule = [];
      contract.paymentPlan = [];
      delete contract.specialTerms;
      delete contract.penaltyPercent;
      delete contract.quantityTolerancePercent;
      delete contract.warrantyMonths;
      contract.canSign = false;
      contract.canRequestChanges = false;
      otps.delete(orderId);
      return ok(contract);
    },
    revisions(orderId: string): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return refusal(orderId);
      // BE SalesContractService.revisionViews: a revision a supplement ended carries SUPPLEMENT, the
      // supplement's number and BE's internal English note as its reason (the FE never shows the note).
      const revisingFor = contract.revisingFor;
      return ok(
        revisions.get(orderId) ??
          (revisingFor
            ? [
                {
                  revision: revisingFor.revision - 1,
                  changeRequestReason: `Amended by supplementary quote ${revisingFor.supplementNumber}`,
                  changeRequestedAt: revisingFor.appliedAt,
                  documentAvailable: true,
                  changeCause: "SUPPLEMENT",
                  supplementNumber: revisingFor.supplementNumber,
                },
              ]
            : contract.revision === 2
              ? [
                  {
                    revision: 1,
                    changeRequestReason: "Điều chỉnh lịch giao theo yêu cầu của khách hàng.",
                    documentAvailable: true,
                    changeCause: "CUSTOMER_REQUEST",
                    supplementNumber: null,
                  },
                ]
              : [
                  {
                    revision: contract.revision ?? 1,
                    sentAt: contract.sentAt,
                    documentAvailable: true,
                  },
                ]),
      );
    },
    verify(code: string): MockResult {
      const normalized = code.replace(/[\s-]/g, "").toUpperCase();
      const contract = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{12}$/.test(normalized)
        ? contracts.find(
            (item) =>
              item.verificationCode === normalized &&
              ["SIGNED", "COMPLETED", "LIQUIDATED"].includes(item.status),
          )
        : undefined;
      if (!contract) return fail(404, "NOT_FOUND", "Không tìm thấy");
      return ok({
        contractNumber: contract.contractNumber,
        revision: contract.revision,
        sellerName: contract.seller.name,
        buyerName: contract.buyer.name,
        status: contract.status,
        customerSignedAt: contract.customerSignature?.signedAt,
        companySignedAt: contract.companySignature?.signedAt,
        // SHA-256 of "%PDF-1.4\n%%EOF", the mock check fixture (not production evidence).
        documentSha256: "4f1949e95440af0ece666ebd5f399c1d77d22de639950784d349fa5feb47dca5",
        testCertificate: true,
      });
    },
    /** GET /orders/me/{orderId}/contract */
    /** A supplement applied to the order (BE SupplementApplication): its contract is reopened for redrawing. */
    applySupplement(orderId: string, amendment: MockOrderAmendment): void {
      const index = contracts.findIndex((c) => c.orderId === orderId);
      const contract = contracts[index];
      if (!contract) return;
      contracts[index] = mockRevisingContract(contract, amendment);
    },

    list(): MockContract[] {
      return contracts
        .filter((contract) => own(contract.orderId) && contract.status !== "DRAFT")
        .map(customerCopy);
    },

    get(orderId: string): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      return contract ? ok(customerCopy(contract)) : refusal(orderId);
    },

    /** GET /orders/me/{orderId}/contract/document → DownloadLink. */
    document(orderId: string, copy?: string): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return refusal(orderId);
      return ok({
        url: documentUrl(contract, copy),
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      });
    },

    /**
     * GET /orders/me/{orderId}/delivery-batches: the schedule in force of an order whose contract is signed (none has a
     * batch before that, BE DeliveryBatchService). The mock moves no window after signing (see `appendixAvailable`), so
     * the window in force is the contract's and no batch has a move. As the customer's `CustomerBatchView`: never
     * `heldCartons` (QUYET-DINH C5).
     */
    schedule(orderId: string): MockResult {
      const order = own(orderId);
      const contract = order ? sent(orderId) : undefined;
      if (!order || !contract) return refusal(orderId);
      return ok({
        orderId: contract.orderId,
        orderNumber: contract.orderNumber,
        contractNumber: contract.contractNumber,
        batches: (contract.signedOn ? contract.deliverySchedule : []).map((batch) => ({
          batchId: mockBatchId(contract.orderId, batch.seq),
          seq: batch.seq,
          state: BATCH_STATE[order.status] ?? "AWAITING_STOCK",
          late: false,
          ...(batch.windowStart ? { contractWindowStart: batch.windowStart } : {}),
          ...(batch.windowEnd ? { contractWindowEnd: batch.windowEnd } : {}),
          ...(batch.windowStart ? { windowStart: batch.windowStart } : {}),
          ...(batch.windowEnd ? { windowEnd: batch.windowEnd } : {}),
          windowChanges: [],
        })),
      });
    },
    signaturePage(orderId: string): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract || !["SIGNED", "COMPLETED", "LIQUIDATED"].includes(contract.status))
        return refusal(orderId);
      return ok({
        url: `https://files.example/contracts/${contract.contractNumber}-certificate.pdf`,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      });
    },
    revisionDocument(orderId: string, revision: number): MockResult {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return refusal(orderId);
      const available =
        revisions
          .get(orderId)
          ?.some((item) => item.revision === revision && item.documentAvailable) ??
        (Number.isInteger(revision) && revision >= 1 && revision <= (contract.revision ?? 1));
      if (!available) return refusal(orderId);
      return ok({
        url: `https://files.example/contracts/${contract.contractNumber}-r${revision}.pdf`,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      });
    },

    /** The CONTRACT card payload (B.7.4); null when the order has no contract sent. */
    cardPayload(orderId: string): Record<string, unknown> | null {
      const contract = own(orderId) ? sent(orderId) : undefined;
      if (!contract) return null;
      return {
        id: contract.id,
        contractId: contract.id,
        number: contract.contractNumber,
        orderId: contract.orderId,
        orderNumber: contract.orderNumber,
        status: contract.status,
        totalAmount: contract.totals.totalAmount,
        currency: "VND",
        freeSampleRounds: contract.freeSampleRounds,
        paymentPlan: contract.paymentPlan,
        ...(contract.sentAt ? { sentAt: contract.sentAt } : {}),
        ...(contract.signedOn ? { signedOn: contract.signedOn } : {}),
        version: contract.version,
        documentPath: `/api/v1/orders/me/${contract.orderId}/contract/document`,
      };
    },
  };
}

export type MockContractBook = ReturnType<typeof createMockContractBook>;
