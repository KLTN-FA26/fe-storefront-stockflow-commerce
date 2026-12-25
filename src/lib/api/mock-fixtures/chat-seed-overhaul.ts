/**
 * Demo conversations of the chat overhaul (CHAT-HOP-DONG §5): a delivered order's thread with what can come after the
 * goods have left (shipments, invoices, a cancellation refused, a return), waiting on another team; a general conversation still waiting for our answer; and a legacy conversation merged into it (D7), kept only as
 * hidden data: merging is gone (C1, D129), so the list never shows it and the general one never names it.
 *
 * Mock layer only.
 */

import { dealOfOrder, invoicesOf, papersOf, reachedAt } from "./chat-seed-order-papers";
import {
  clock,
  DAY,
  emptyTalk,
  HOUR,
  office,
  officeAfter,
  officeBefore,
  talkWriter,
  workday,
  type ChatSeedContext,
  type Payload,
} from "./chat-seed-writer";
import { MOCK_GREEN_CUP } from "./deal-goods";
import { MOCK_FRESH_ORDER_ID } from "./order-fresh";
import { seedMockReturns } from "./returns-seed";
import { MOCK_QUOTE_IDS } from "./wf02";

import type { MockOrder } from "./orders";

export const MOCK_CHAT_OVERHAUL_IDS = {
  /** About a delivered order: WAITING_ON_INTERNAL, the after-sales cards. */
  afterSalesThread: "c4a70000-0000-4000-8000-000000000004",
  /** General, ACTIVE, the customer's last message unanswered. */
  generalThread: "c4a70000-0000-4000-8000-000000000005",
  /** Legacy, hidden: merged into `generalThread` (CLOSED, `mergedIntoId`), off the list, linked from nowhere. */
  mergedThread: "c4a70000-0000-4000-8000-000000000006",
} as const;

/** D11.1, refused: the goods were already being printed. */
const refusedCancellation = (order: MockOrder, requestedAt: string): Payload => ({
  requestId: "cc0c0000-0000-4000-8000-000000000001",
  orderId: order.orderId,
  orderNumber: order.orderNumber,
  status: "REJECTED",
  reasonCode: "CUSTOMER_REQUEST",
  requestedAt,
  decidedAt: new Date(Date.parse(requestedAt) + 3 * HOUR).toISOString(),
  decisionNote: "Hàng đang in theo thiết kế riêng của Quý khách nên chúng tôi không hủy được.",
  currency: order.currency,
});

/** D11.2: the return the return mock holds for this order, with its number, its deadline and its cartons. */
function returnPaper(ctx: ChatSeedContext, order: MockOrder): Payload | null {
  const [row] = seedMockReturns(
    ctx.customerId,
    (id) => (id === order.orderId ? order : undefined),
    { awaiting: order.orderId, resolved: "" },
    ctx.at,
  );
  if (!row) return null;
  return {
    returnRequestId: row.id,
    rmaNumber: row.rmaNumber,
    orderId: row.orderId,
    orderNumber: row.orderNumber,
    status: row.status,
    requestedAt: row.requestedAt,
    returnDeadline: row.returnDeadline,
    lines: row.lines.map((line) => ({
      sku: line.sku,
      productName:
        order.lines.find(({ lineId }) => lineId === line.orderLineId)?.designName ??
        line.productName,
      requestedQuantity: line.requestedQuantity,
      approvedQuantity: line.approvedQuantity,
    })),
    currency: order.currency,
  };
}

function seedAfterSalesTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const order = ctx.order(MOCK_FRESH_ORDER_ID);
  const papers = papersOf(order, null, at);
  const quoted = officeBefore(order.placedAt, 5, "10:20");
  const c = emptyTalk(MOCK_CHAT_OVERHAUL_IDS.afterSalesThread, ctx.customerId, {
    subject: "Trả hai thùng bị móp",
    status: "WAITING_ON_INTERNAL",
    createdAt: quoted,
  });
  ctx.add(c);
  ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
  ctx.register(dealOfOrder(order, null));

  const say = talkWriter(ctx, c);
  say.paper("QUOTE", papers.quote(), quoted);
  say.paper("CONTRACT", papers.contract(), clock(order.placedAt, "13:40"));
  say.paper("PAYMENT_INFO", papers.transfer(1), clock(order.placedAt, "13:41"));
  say.paper(
    "CANCELLATION_REQUEST",
    refusedCancellation(order, clock(order.placedAt, "09:15", 5)),
    clock(order.placedAt, "09:15", 5),
    "CLOSED",
  );
  const shipped = reachedAt(order, "SHIPPED");
  say.paper(
    "PRODUCTION_PROGRESS",
    papers.progress("ARRIVED"),
    new Date(Date.parse(shipped) - 5 * HOUR).toISOString(),
    "OPEN",
  );
  const trips = order.shipments ?? [];
  const invoices = invoicesOf(order);
  const back = returnPaper(ctx, order);
  const claimed = String(back?.requestedAt ?? new Date(at.getTime() - 5 * DAY).toISOString());
  const claim = () => {
    if (back) say.paper("RETURN_REQUEST", back, claimed, "OPEN");
    say.we(
      "Chúng tôi đã duyệt trả hai thùng móp. Quý khách gửi về kho theo thông tin trong yêu cầu.",
      officeAfter(claimed, "15:10"),
    );
  };
  // Each delivery with its invoice, and the claim against the first one between the two.
  trips.forEach(({ shipmentCode, outcomeAt = shipped }, index) => {
    say.paper(
      "ORDER_STATUS",
      papers.shipped(shipmentCode, "DELIVERED", outcomeAt),
      outcomeAt,
      index < trips.length - 1 ? "SUPERSEDED" : "OPEN",
    );
    const invoice = invoices.find((one) => one.shipmentCode === shipmentCode);
    if (invoice) say.paper("INVOICE", invoice, clock(outcomeAt, "10:30"), "ACTED");
    if (index === 0) claim();
  });
  say.customer("Phí gửi hai thùng về kho thì bên nào trả ạ?", workday(at, 1, "10:40"));
  say.we(
    "Dạ, chúng tôi đang hỏi kế toán về phí gửi trả, có câu trả lời sẽ nhắn Quý khách tại đây.",
    workday(at, 1, "11:05"),
  );
  say.read();
}

function seedGeneralTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const quote = ctx.quotePayload(MOCK_QUOTE_IDS.changesRequested);
  const opened = workday(at, 9, "14:02");
  const general = emptyTalk(MOCK_CHAT_OVERHAUL_IDS.generalThread, ctx.customerId, {
    subject: "Hỏi về ly và túi giấy",
    general: true,
    createdAt: opened,
  });
  ctx.add(general);
  const say = talkWriter(ctx, general);
  const cup = MOCK_GREEN_CUP.designName.toLowerCase();
  say.customer(`Cho mình giá 50 thùng ${cup}, giao Hà Nội ạ.`, opened);
  say.we("Dạ, chúng tôi lập báo giá rồi gửi Quý khách tại đây.", clock(opened, "14:11"));
  if (quote) {
    ctx.attach(general, "QUOTE", String(quote.quoteId), String(quote.number), String(quote.status));
    say.paper("QUOTE", quote, office(String(quote.sentAt), "10:20"));
  }
  say.customer("Túi giấy trắng in logo một màu có làm được không ạ?", workday(at, 2, "14:02"));
  say.we("Dạ được. Quý khách gửi hình mẫu, chúng tôi xem giúp.", workday(at, 2, "14:16"));
  say.file(
    [
      {
        id: "a7700000-0000-4000-8000-000000000002",
        fileName: "tui-trang-mau.webp",
        contentType: "image/webp",
        sizeBytes: 212_480,
        url: "/print/product-bag-kraft-white.webp",
      },
    ],
    workday(at, 2, "14:40"),
    "Mình muốn giống túi này.",
  );
  say.we(
    "Dạ, hình này in một màu được. Túi có quai giấy xoắn như trong ảnh.",
    workday(at, 2, "15:03"),
  );

  const merged = emptyTalk(MOCK_CHAT_OVERHAUL_IDS.mergedThread, ctx.customerId, {
    subject: "Giá ly giấy kraft",
    status: "CLOSED",
    general: true,
    createdAt: workday(at, 3, "10:05"),
    mergedIntoId: general.id,
    mergedAt: workday(at, 1, "09:00"),
    resolvedAt: workday(at, 1, "09:00"),
  });
  ctx.add(merged);
  const aside = talkWriter(ctx, merged);
  aside.customer("Cho mình xin giá ly giấy kraft, khoảng 30 thùng.", workday(at, 3, "10:05"));
  ctx.post(merged, {
    kind: "SYSTEM",
    visibility: "CUSTOMER",
    senderType: "SYSTEM",
    body: `Cuộc trò chuyện này đã được gộp vào «${general.subject ?? ""}»`,
    sentAt: workday(at, 1, "09:00"),
  });
  aside.read();

  say.customer("Nếu in thêm mặt sau túi thì giá thay đổi thế nào ạ?", workday(at, 1, "18:05"));
  say.read();
}

export function seedOverhaulConversations(ctx: ChatSeedContext): void {
  seedAfterSalesTalk(ctx);
  seedGeneralTalk(ctx);
}
