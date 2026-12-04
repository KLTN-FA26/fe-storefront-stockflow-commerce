/**
 * Demo conversations of the chat overhaul (CHAT-HOP-DONG §5): an order's after-sales thread waiting on another team
 * with the four new cards (cancellation request, return request, failed delivery, printing progress), a general
 * conversation still waiting for Sales' answer, and a conversation merged into it (D7). Built by the chat mock's own
 * writers, so seq, ids and views follow the same rules as everything else in the store.
 *
 * Mock layer only.
 */

import type { StoredConversation, StoredMessage } from "./chat";
import { MOCK_AGENT } from "./chat-seed";

export const MOCK_CHAT_OVERHAUL_IDS = {
  /** About a delivered order: WAITING_ON_INTERNAL, the four after-sales cards. */
  afterSalesThread: "c4a70000-0000-4000-8000-000000000004",
  /** General, ACTIVE, the customer's last message unanswered; the merged one went into it. */
  generalThread: "c4a70000-0000-4000-8000-000000000005",
  /** Merged into `generalThread` (CLOSED, `mergedIntoId`). */
  mergedThread: "c4a70000-0000-4000-8000-000000000006",
} as const;

/** The seeded return of the delivered order (mock-fixtures/returns.ts `seedMockReturns`, n = 1). */
const SEEDED_RETURN_ID = "7e7a0000-0000-4000-8000-000000000001";

type Post = (
  c: StoredConversation,
  message: Omit<StoredMessage, "id" | "seq" | "sentAt" | "attachments" | "deleted"> &
    Partial<Pick<StoredMessage, "sentAt" | "attachments">>,
) => StoredMessage;

export interface OverhaulSeedContext {
  customerId: string;
  at: Date;
  add: (c: StoredConversation) => void;
  post: Post;
  attach: (c: StoredConversation, kind: string, refId: string, label?: string) => void;
  /** The delivered order the after-sales cards are about, and its number when the order mock knows it. */
  order: { id: string; number?: string | undefined };
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const conversation = (
  id: string,
  customerId: string,
  fields: Partial<StoredConversation> & Pick<StoredConversation, "status" | "createdAt">,
): StoredConversation => ({
  id,
  customerId,
  agentOnline: true,
  assigned: true,
  contexts: [],
  messages: [],
  customerReadSeq: 0,
  general: false,
  ...fields,
});

/** The four D11 payloads, at the states a demo shows best. */
function afterSalesCards(ctx: OverhaulSeedContext, ago: (ms: number) => string) {
  const order = {
    orderId: ctx.order.id,
    ...(ctx.order.number ? { orderNumber: ctx.order.number } : {}),
  };
  const dueIn = (days: number) =>
    new Date(ctx.at.getTime() + days * DAY).toISOString().slice(0, 10);
  return [
    {
      kind: "PRODUCTION_PROGRESS",
      state: "OPEN",
      body: "Tiến độ in đợt 1",
      sentAt: ago(6 * DAY),
      payload: {
        productionOrderId: "9d0d0000-0000-4000-8000-000000000001",
        ...order,
        batchSeq: 1,
        stage: "ARRIVED",
        expectedCompletionDate: dueIn(-5),
        cartonsOrdered: 40,
        cartonsReceived: 40,
        updatedAt: ago(5 * DAY),
      },
    },
    {
      kind: "CANCELLATION_REQUEST",
      state: "CLOSED",
      body: "Yêu cầu huỷ đơn",
      sentAt: ago(4 * DAY),
      payload: {
        requestId: "cc0c0000-0000-4000-8000-000000000001",
        ...order,
        status: "REJECTED",
        reasonCode: "CUSTOMER_REQUEST",
        requestedAt: ago(4 * DAY),
        decidedAt: ago(4 * DAY - 3 * HOUR),
        decisionNote: "Hàng đã in xong theo mẫu riêng của anh/chị nên bên em không huỷ được ạ.",
        currency: "VND",
      },
    },
    {
      kind: "DELIVERY_FAILURE",
      state: "OPEN",
      body: "Giao không thành công",
      sentAt: ago(2 * DAY),
      payload: {
        caseId: "dfc00000-0000-4000-8000-000000000001",
        ...order,
        shipmentCode: "SH-20261128-0003",
        status: "REDELIVERY",
        awaitingReceipt: false,
        dueAt: dueIn(3),
        reasonCode: "CUSTOMER_ABSENT",
        redeliveryMode: "WITH_BATCH",
        travelsWithBatchSeq: 2,
        currency: "VND",
        updatedAt: ago(DAY),
      },
    },
    {
      kind: "RETURN_REQUEST",
      state: "OPEN",
      body: "Yêu cầu trả hàng",
      sentAt: ago(20 * HOUR),
      payload: {
        returnRequestId: SEEDED_RETURN_ID,
        rmaNumber: "RMA-DEMO-0001",
        ...order,
        status: "AWAITING_RETURN",
        returnDeadline: dueIn(10),
        lines: [
          {
            sku: "LY-GIAY-DEMO-12OZ-XANH",
            productName: "Ly giấy 12oz logo xanh",
            requestedQuantity: 2,
            approvedQuantity: 1,
          },
        ],
        currency: "VND",
        updatedAt: ago(18 * HOUR),
      },
    },
  ];
}

export function seedOverhaulConversations(ctx: OverhaulSeedContext): void {
  const ago = (ms: number) => new Date(ctx.at.getTime() - ms).toISOString();
  const agent = { senderId: MOCK_AGENT.id, senderName: MOCK_AGENT.name };
  const customer = { senderType: "CUSTOMER" as const, senderId: ctx.customerId, senderName: "Bạn" };
  const ids = MOCK_CHAT_OVERHAUL_IDS;

  const afterSales = conversation(ids.afterSalesThread, ctx.customerId, {
    subject: "Giao lại và trả hàng đơn ly giấy",
    status: "WAITING_ON_INTERNAL",
    createdAt: ago(6 * DAY),
  });
  ctx.add(afterSales);
  ctx.attach(afterSales, "ORDER", ctx.order.id, ctx.order.number);
  for (const card of afterSalesCards(ctx, ago)) {
    ctx.post(afterSales, {
      kind: "CARD",
      visibility: "CUSTOMER",
      senderType: "SYSTEM",
      body: card.body,
      card: { kind: card.kind, state: card.state, payload: card.payload },
      sentAt: card.sentAt,
    });
  }
  ctx.post(afterSales, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    ...customer,
    body: "Phí giao lại lần này bên mình tính thế nào ạ?",
    sentAt: ago(3 * HOUR),
  });
  ctx.post(afterSales, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    senderType: "AGENT",
    ...agent,
    body: "Dạ em đang hỏi Kế toán về phí giao lại, có kết quả em báo anh/chị ngay ạ.",
    sentAt: ago(2 * HOUR),
  });
  afterSales.customerReadSeq = afterSales.messages.at(-1)?.seq ?? 0;

  const general = conversation(ids.generalThread, ctx.customerId, {
    subject: "Hỏi chung về mẫu ly giấy",
    status: "ACTIVE",
    createdAt: ago(5 * DAY),
    general: true,
  });
  ctx.add(general);
  ctx.post(general, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    ...customer,
    body: "Shop có mẫu ly giấy 2 lớp màu kraft không ạ?",
    sentAt: ago(5 * DAY),
  });
  ctx.post(general, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    senderType: "AGENT",
    ...agent,
    body: "Dạ có ạ, bên em có ly 2 lớp kraft 8oz, 12oz và 16oz.",
    sentAt: ago(5 * DAY - HOUR),
  });

  const merged = conversation(ids.mergedThread, ctx.customerId, {
    subject: "Giá ly 16oz kraft",
    status: "CLOSED",
    createdAt: ago(3 * DAY),
    general: true,
    mergedIntoId: general.id,
    mergedAt: ago(DAY),
    resolvedAt: ago(DAY),
  });
  ctx.add(merged);
  ctx.post(merged, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    ...customer,
    body: "Cho mình xin giá ly 16oz kraft, khoảng 30 thùng.",
    sentAt: ago(3 * DAY),
  });
  ctx.post(merged, {
    kind: "SYSTEM",
    visibility: "CUSTOMER",
    senderType: "SYSTEM",
    body: `Cuộc trò chuyện này đã được gộp vào «${general.subject ?? ""}»`,
    sentAt: ago(DAY),
  });
  merged.customerReadSeq = merged.messages.at(-1)?.seq ?? 0;
  ctx.post(general, {
    kind: "SYSTEM",
    visibility: "CUSTOMER",
    senderType: "SYSTEM",
    body: `Đã gộp cuộc trò chuyện «${merged.subject ?? ""}» vào đây`,
    sentAt: ago(DAY),
  });
  ctx.post(general, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    ...customer,
    body: "Vậy giá ly 16oz kraft 30 thùng là bao nhiêu ạ?",
    sentAt: ago(40 * 60_000),
  });
  general.customerReadSeq = general.messages.at(-1)?.seq ?? 0;
}
