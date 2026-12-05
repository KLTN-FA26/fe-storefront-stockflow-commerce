/**
 * Demo conversations of chat by deal, option A (contract `chat-deal-api.md`, mockup `chat-deal-mockup.html`):
 *
 * - "Ly giấy Tết 2027": two deals the customer sees (cups: quote → order → contract → installments → a delivered
 *   batch → an invoice; lids: a request and a quote waiting for them), "Thiết kế" messages, a message of no deal, a
 *   Sales message of a deal still in draft (the customer sees it untagged), and replies that joined their deal.
 * - "Hộp bánh Trung thu": four deals, so the filter row folds them into its "Giao dịch 4 ▾" menu.
 *
 * Built by the chat mock's own writers, so seq, ids and views follow the same rules as everything else.
 *
 * Mock layer only.
 */

import type { StoredConversation, StoredMessage } from "./chat";
import type { MockDeal } from "./chat-deals";
import {
  MOCK_AGENT,
  localContractPayload,
  localQuotePayload,
  localTransferPayload,
} from "./chat-seed";
import { MOCK_DESIGN_IDS } from "./design-seed";

export const MOCK_CHAT_DEAL_IDS = {
  /** Two deals, "Thiết kế", replies: the demo of the filter row and the panel grouped by deal. */
  projectThread: "c4a70000-0000-4000-8000-000000000010",
  /** Four deals: the filter row's menu. */
  manyDealsThread: "c4a70000-0000-4000-8000-000000000011",
} as const;

/** Deal keys are UUIDv7 quote ids: they sort in the order the quotes were made. */
export const MOCK_DEAL_KEYS = {
  cups: "0193a0b4-0000-7000-8000-000000000012",
  lids: "0193f0c2-0000-7000-8000-000000000019",
  /** Sales' draft: the customer cannot see it yet. */
  draft: "0194a100-0000-7000-8000-000000000021",
  boxes: [
    "0193d000-0000-7000-8000-000000000001",
    "0193d000-0000-7000-8000-000000000002",
    "0193d000-0000-7000-8000-000000000003",
    "0193d000-0000-7000-8000-000000000004",
  ],
} as const;

// The design mock seeds the same two projects (`MOCK_PROJECT_IDS.tet` / `.mooncake`, pinned by chat-deals.test). They
// are written out, not imported: the chat mock must seed even when the design mock's seed module is unavailable.
const PROJECT = { id: "5a1e3300-0000-4000-8000-0000000000a1", name: "Ly giấy Tết 2027" };
const BOX_PROJECT = { id: "5a1e3300-0000-4000-8000-0000000000a2", name: "Hộp bánh Trung thu" };
const CUPS_ORDER = { id: "0193b7aa-0000-7000-8000-000000000034", number: "SO-20261120-0034" };
const CUPS_CONTRACT = { id: "0193c1d0-0000-7000-8000-000000000021", number: "HD-20261120-0021" };

type Post = (
  c: StoredConversation,
  message: Omit<StoredMessage, "id" | "seq" | "sentAt" | "attachments" | "deleted"> &
    Partial<Pick<StoredMessage, "sentAt" | "attachments">>,
) => StoredMessage;

export interface DealSeedContext {
  customerId: string;
  at: Date;
  add: (c: StoredConversation) => void;
  post: Post;
  attach: (
    c: StoredConversation,
    kind: string,
    refId: string,
    label?: string,
    status?: string,
  ) => void;
  register: (deal: MockDeal) => void;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const conversation = (id: string, customerId: string, createdAt: string): StoredConversation => ({
  id,
  customerId,
  status: "ACTIVE",
  agentOnline: true,
  assigned: true,
  createdAt,
  contexts: [],
  messages: [],
  customerReadSeq: 0,
  general: false,
});

/** A QUOTE card's payload for one line of `cartons` at `unitPrice`, 10% VAT. */
function quote(
  at: Date,
  fields: {
    id: string;
    number: string;
    status: string;
    project: { id: string; name: string };
    name: string;
    cartons: number;
    unitPrice: number;
    validDays?: number;
  },
) {
  const units = fields.cartons * 1000;
  const lineTotal = units * fields.unitPrice;
  return {
    ...localQuotePayload(at),
    id: fields.id,
    quoteId: fields.id,
    number: fields.number,
    status: fields.status,
    projectId: fields.project.id,
    projectName: fields.project.name,
    version: 1,
    validUntil: new Date(at.getTime() + (fields.validDays ?? 10) * DAY).toISOString(),
    lines: [
      {
        id: `${fields.id.slice(0, 24)}0000000000aa`,
        lineNo: 1,
        sku: null,
        name: fields.name,
        designName: fields.name,
        cartons: fields.cartons,
        unitsPerCarton: 1000,
        units,
        unitPrice: fields.unitPrice,
        lineTotal,
      },
    ],
    proposedTotal: Math.round(lineTotal * 1.1),
  };
}

function seedProjectThread(ctx: DealSeedContext, ago: (ms: number) => string) {
  const { at, post } = ctx;
  const agent = { senderId: MOCK_AGENT.id, senderName: MOCK_AGENT.name };
  const customer = { senderId: ctx.customerId, senderName: "Bạn" };
  const shown = { visibility: "CUSTOMER" as const };

  ctx.register({
    key: MOCK_DEAL_KEYS.cups,
    projectId: PROJECT.id,
    quote: {
      id: MOCK_DEAL_KEYS.cups,
      number: "QT-20261118-0012",
      status: "CONVERTED",
      visible: true,
    },
    order: {
      ...CUPS_ORDER,
      status: "SHIPPED",
      total: 96_800_000,
      currency: "VND",
      visible: true,
    },
    contract: { ...CUPS_CONTRACT, status: "SIGNED", visible: true },
    installments: {
      paid: 2,
      total: 3,
      paidAmount: 67_760_000,
      totalAmount: 96_800_000,
      outstanding: 29_040_000,
      nextDueDate: new Date(at.getTime() + 14 * DAY).toISOString().slice(0, 10),
      nextDueAmount: 29_040_000,
    },
    shipping: {
      deliveryBatches: 2,
      shipments: [
        {
          id: "0193d2a0-0000-7000-8000-000000000007",
          code: "SH-20261129-0007",
          status: "DELIVERED",
          deliveryBatchSeq: 1,
          handedOverAt: ago(6 * DAY + 8 * HOUR),
          outcomeAt: ago(6 * DAY),
        },
      ],
    },
    invoices: [
      {
        id: "0193e0f0-0000-7000-8000-000000000123",
        code: "EI-20261130-0123",
        symbol: "C26TAA",
        invoiceNumber: 123,
        issueDate: ago(5 * DAY).slice(0, 10),
        grandTotal: 48_400_000,
        currency: "VND",
        status: "ISSUED",
      },
    ],
  });
  ctx.register({
    key: MOCK_DEAL_KEYS.lids,
    projectId: PROJECT.id,
    quote: { id: MOCK_DEAL_KEYS.lids, number: "QT-20261126-0019", status: "SENT", visible: true },
    order: null,
    contract: null,
    installments: null,
    shipping: null,
    invoices: [],
  });
  ctx.register({
    key: MOCK_DEAL_KEYS.draft,
    projectId: PROJECT.id,
    quote: {
      id: MOCK_DEAL_KEYS.draft,
      number: "QT-20261204-0021",
      status: "DRAFT",
      visible: false,
    },
    order: null,
    contract: null,
    installments: null,
    shipping: null,
    invoices: [],
  });

  const c = conversation(MOCK_CHAT_DEAL_IDS.projectThread, ctx.customerId, ago(18 * DAY));
  ctx.add(c);
  ctx.attach(c, "DESIGN", MOCK_DESIGN_IDS.approved, "Ly 12oz Tết v3", "APPROVED");
  ctx.attach(c, "DESIGN", MOCK_DESIGN_IDS.pending, "Nắp 90 mm logo v1", "APPROVED");
  ctx.attach(c, "QUOTE", MOCK_DEAL_KEYS.cups, "QT-20261118-0012", "CONVERTED");
  ctx.attach(c, "ORDER", CUPS_ORDER.id, CUPS_ORDER.number, "SHIPPED");
  ctx.attach(c, "CONTRACT", CUPS_CONTRACT.id, CUPS_CONTRACT.number, "SIGNED");
  ctx.attach(c, "QUOTE", MOCK_DEAL_KEYS.lids, "QT-20261126-0019", "SENT");

  post(c, {
    ...shown,
    ...customer,
    kind: "ATTACHMENT",
    senderType: "CUSTOMER",
    deal: "DESIGN",
    body: "Mình gửi bản in ly 12oz mẫu Tết, nhờ bên em xem giúp.",
    attachments: [
      {
        id: "a7700000-0000-4000-8000-000000000001",
        fileName: "ly-12oz-tet-v2.png",
        contentType: "image/png",
        sizeBytes: 947_534,
        url: "/logo.png",
      },
    ],
    sentAt: ago(18 * DAY),
  });
  post(c, {
    ...shown,
    ...agent,
    kind: "TEXT",
    senderType: "AGENT",
    deal: "DESIGN",
    body: "Logo lệch 2 mm, em chỉnh thành bản v3 rồi ạ.",
    sentAt: ago(18 * DAY - 40 * 60_000),
  });
  const cupsQuote = quote(at, {
    id: MOCK_DEAL_KEYS.cups,
    number: "QT-20261118-0012",
    status: "CONVERTED",
    project: PROJECT,
    name: "Ly giấy 12oz in Tết",
    cartons: 40,
    unitPrice: 2_200,
  });
  post(c, {
    ...shown,
    ...agent,
    kind: "CARD",
    senderType: "AGENT",
    body: "Báo giá QT-20261118-0012",
    card: {
      kind: "QUOTE",
      state: "ACTED",
      payload: {
        ...cupsQuote,
        convertedOrderId: CUPS_ORDER.id,
        convertedOrderNumber: CUPS_ORDER.number,
      },
    },
    sentAt: ago(17 * DAY),
  });
  const contract = {
    ...localContractPayload(at),
    id: CUPS_CONTRACT.id,
    contractId: CUPS_CONTRACT.id,
    number: CUPS_CONTRACT.number,
    orderId: CUPS_ORDER.id,
    orderNumber: CUPS_ORDER.number,
    status: "SIGNED",
    totalAmount: 96_800_000,
    signedOn: ago(15 * DAY).slice(0, 10),
    paymentPlan: [
      {
        seq: 1,
        name: "Đặt cọc",
        milestone: "ON_SIGNING",
        amount: 29_040_000,
        percent: 30,
        dueDays: 7,
      },
      {
        seq: 2,
        name: "Trước giao lô 1",
        milestone: "BEFORE_DELIVERY",
        amount: 38_720_000,
        percent: 40,
        deliveryBatchSeq: 1,
      },
      {
        seq: 3,
        name: "Sau giao lô 2",
        milestone: "AFTER_DELIVERY",
        amount: 29_040_000,
        percent: 30,
        dueDays: 14,
        deliveryBatchSeq: 2,
      },
    ],
    documentPath: `/api/v1/orders/me/${CUPS_ORDER.id}/contract/document`,
  };
  post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: `Hợp đồng ${CUPS_CONTRACT.number}`,
    card: { kind: "CONTRACT", state: "ACTED", payload: contract },
    sentAt: ago(15 * DAY),
  });
  const transfer = (
    seq: number,
    name: string,
    amount: number,
    status: string,
    reminder = false,
  ) => ({
    ...localTransferPayload(at, contract),
    installmentId: `1a5e0000-0000-4000-8000-0000000000a${seq}`,
    projectId: PROJECT.id,
    projectName: PROJECT.name,
    orderId: CUPS_ORDER.id,
    orderNumber: CUPS_ORDER.number,
    seq,
    name,
    amount: status === "PAID" ? 0 : amount,
    installmentAmount: amount,
    status,
    reminder,
    transferContent: `HD0021 DOT${seq}`,
    dueDate: new Date(at.getTime() + (reminder ? 14 : -10) * DAY).toISOString().slice(0, 10),
  });
  post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: "Thông tin chuyển khoản HD0021 DOT1",
    card: {
      kind: "PAYMENT_INFO",
      state: "ACTED",
      payload: transfer(1, "Đặt cọc", 29_040_000, "PAID"),
    },
    sentAt: ago(15 * DAY - 5 * 60_000),
  });
  post(c, {
    ...shown,
    ...customer,
    kind: "TEXT",
    senderType: "CUSTOMER",
    body: "Bên mình muốn làm thêm nắp ly 90 mm in logo cho dự án này.",
    sentAt: ago(9 * DAY),
  });
  post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: `Yêu cầu báo giá cả dự án: ${PROJECT.name}`,
    card: {
      kind: "QUOTE_REQUEST",
      state: "ACTED",
      payload: {
        scope: "PROJECT",
        requestId: "0193f0a0-0000-7000-8000-000000000007",
        projectId: PROJECT.id,
        projectName: PROJECT.name,
        status: "CLOSED",
        desiredDeliveryDate: new Date(at.getTime() + 10 * DAY).toISOString().slice(0, 10),
        requestedAt: ago(9 * DAY - 4 * 60_000),
        lines: [
          {
            designId: MOCK_DESIGN_IDS.pending,
            designName: "Nắp 90 mm logo v1",
            designStatus: "APPROVED",
            customerSku: "NAP-90-LOGO",
            cartons: 20,
          },
        ],
        quoteId: MOCK_DEAL_KEYS.lids,
        quoteNumber: "QT-20261126-0019",
        outcome: "QUOTED",
      },
    },
    sentAt: ago(9 * DAY - 4 * 60_000),
  });
  const lids = post(c, {
    ...shown,
    ...agent,
    kind: "CARD",
    senderType: "AGENT",
    body: "Báo giá QT-20261126-0019",
    card: {
      kind: "QUOTE",
      state: "OPEN",
      payload: quote(at, {
        id: MOCK_DEAL_KEYS.lids,
        number: "QT-20261126-0019",
        status: "SENT",
        project: PROJECT,
        name: "Nắp ly 90 mm in logo",
        cartons: 20,
        unitPrice: 700,
        validDays: 5,
      }),
    },
    sentAt: ago(9 * DAY - 6 * HOUR),
  });
  post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: "Thông tin chuyển khoản HD0021 DOT2",
    card: {
      kind: "PAYMENT_INFO",
      state: "ACTED",
      payload: transfer(2, "Trước giao lô 1", 38_720_000, "PAID"),
    },
    sentAt: ago(7 * DAY),
  });
  post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: "Đơn SO-20261120-0034 đã giao lô 1",
    card: {
      kind: "ORDER_STATUS",
      state: "ACTED",
      payload: {
        orderId: CUPS_ORDER.id,
        orderNumber: CUPS_ORDER.number,
        shipmentId: "0193d2a0-0000-7000-8000-000000000007",
        shipmentCode: "SH-20261129-0007",
        status: "DELIVERED",
        packageCount: 20,
        occurredAt: ago(6 * DAY),
      },
    },
    sentAt: ago(6 * DAY),
  });
  post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: "Hoá đơn 0000123",
    card: {
      kind: "INVOICE",
      state: "ACTED",
      payload: {
        id: "0193e0f0-0000-7000-8000-000000000123",
        code: "EI-20261130-0123",
        status: "ISSUED",
        orderId: CUPS_ORDER.id,
        orderNumber: CUPS_ORDER.number,
        symbol: "C26TAA",
        invoiceNumber: 123,
        issueDate: ago(5 * DAY).slice(0, 10),
        currency: "VND",
        subtotal: 44_000_000,
        taxTotal: 4_400_000,
        grandTotal: 48_400_000,
        hasPdf: true,
        hasXml: true,
      },
    },
    sentAt: ago(5 * DAY),
  });
  post(c, {
    ...shown,
    ...agent,
    kind: "TEXT",
    senderType: "AGENT",
    deal: MOCK_DEAL_KEYS.draft,
    body: "Em đang lập thêm báo giá cốc 16oz cho đợt sau, gửi chị trong tuần ạ.",
    sentAt: ago(4 * DAY),
  });
  const ask = post(c, {
    ...shown,
    ...customer,
    kind: "TEXT",
    senderType: "CUSTOMER",
    deal: MOCK_DEAL_KEYS.lids,
    replyToId: lids.id,
    body: "Nếu lấy 30 thùng thì đơn giá nắp còn bao nhiêu em?",
    sentAt: ago(DAY),
  });
  post(c, {
    ...shown,
    ...agent,
    kind: "TEXT",
    senderType: "AGENT",
    deal: MOCK_DEAL_KEYS.lids,
    replyToId: ask.id,
    body: "Dạ 30 thùng còn 650 ₫/cái, em sửa báo giá gửi lại chị trong sáng nay.",
    sentAt: ago(DAY - 15 * 60_000),
  });
  const reminder = post(c, {
    ...shown,
    kind: "CARD",
    senderType: "SYSTEM",
    body: "Nhắc thanh toán HD0021 DOT3",
    card: {
      kind: "PAYMENT_REMINDER",
      state: "OPEN",
      payload: transfer(3, "Sau giao lô 2", 29_040_000, "DUE", true),
    },
    sentAt: ago(5 * HOUR),
  });
  post(c, {
    ...shown,
    ...customer,
    kind: "TEXT",
    senderType: "CUSTOMER",
    deal: MOCK_DEAL_KEYS.cups,
    replyToId: reminder.id,
    body: "Đợt 3 bên mình chuyển ngay khi nhận lô 2 nhé.",
    sentAt: ago(3 * HOUR),
  });
  post(c, {
    ...shown,
    ...customer,
    kind: "TEXT",
    senderType: "CUSTOMER",
    deal: "DESIGN",
    body: "Gửi thêm bản nắp in 2 màu để tham khảo.",
    sentAt: ago(HOUR),
  });
  c.customerReadSeq = c.messages.at(-1)?.seq ?? 0;
}

function seedManyDealsThread(ctx: DealSeedContext, ago: (ms: number) => string) {
  const agent = { senderId: MOCK_AGENT.id, senderName: MOCK_AGENT.name };
  const boxes = [
    { number: "QT-20261010-0003", status: "ACCEPTED", state: "ACTED", name: "Hộp bánh 4 cái" },
    {
      number: "QT-20261015-0007",
      status: "CHANGES_REQUESTED",
      state: "ACTED",
      name: "Hộp bánh 6 cái",
    },
    { number: "QT-20261020-0011", status: "EXPIRED", state: "EXPIRED", name: "Túi giấy quai xách" },
    { number: "QT-20261101-0002", status: "SENT", state: "OPEN", name: "Hộp bánh 2 cái" },
  ];
  const c = conversation(MOCK_CHAT_DEAL_IDS.manyDealsThread, ctx.customerId, ago(60 * DAY));
  ctx.add(c);
  boxes.forEach((box, index) => {
    const key = MOCK_DEAL_KEYS.boxes[index] ?? "";
    ctx.register({
      key,
      projectId: BOX_PROJECT.id,
      quote: { id: key, number: box.number, status: box.status, visible: true },
      order: null,
      contract: null,
      installments: null,
      shipping: null,
      invoices: [],
    });
    ctx.attach(c, "QUOTE", key, box.number, box.status);
    ctx.post(c, {
      visibility: "CUSTOMER",
      ...agent,
      kind: "CARD",
      senderType: "AGENT",
      body: `Báo giá ${box.number}`,
      card: {
        kind: "QUOTE",
        state: box.state,
        payload: quote(ctx.at, {
          id: key,
          number: box.number,
          status: box.status,
          project: BOX_PROJECT,
          name: box.name,
          cartons: 30 + index * 10,
          unitPrice: 3_000 + index * 500,
          validDays: box.status === "EXPIRED" ? -3 : 7,
        }),
      },
      sentAt: ago((50 - index * 12) * DAY),
    });
  });
  ctx.post(c, {
    visibility: "CUSTOMER",
    ...agent,
    kind: "TEXT",
    senderType: "AGENT",
    deal: MOCK_DEAL_KEYS.boxes[3],
    body: "Báo giá hộp 2 cái còn hiệu lực 7 ngày, chị xem giúp em nhé.",
    sentAt: ago(2 * DAY),
  });
  c.customerReadSeq = c.messages.at(-1)?.seq ?? 0;
}

/** Seeds both demo conversations and registers their deals. */
export function seedDealConversations(ctx: DealSeedContext) {
  const ago = (ms: number) => new Date(ctx.at.getTime() - ms).toISOString();
  seedProjectThread(ctx, ago);
  seedManyDealsThread(ctx, ago);
}
