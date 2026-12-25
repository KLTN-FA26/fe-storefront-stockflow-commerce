/**
 * Demo conversations of the chat mock: the green-logo cup whose contract waits to be signed, a payment that is overdue,
 * a resolved talk that asks for a rating and a closed one.
 *
 * Mock layer only.
 */

import {
  MOCK_CHAT_DESIGN_ID,
  MOCK_CHAT_IDS,
  localContractPayload,
  localDesignRequestPayload,
  localQuotePayload,
} from "./chat-seed";
import { dealOfOrder, papersOf } from "./chat-seed-order-papers";
import {
  clock,
  DAY,
  emptyTalk,
  office,
  officeBefore,
  talkWriter,
  workday,
  type ChatSeedContext,
} from "./chat-seed-writer";
import { MOCK_GREEN_CUP } from "./deal-goods";
import { seededMockOrderId, seededMockOrderIndex } from "./orders";
import { MOCK_SUPPLEMENT_IDS } from "./quote-supplements";
import { MOCK_CONTRACT_ORDER_IDS, MOCK_QUOTE_IDS } from "./wf02";

/**
 * The request, the quote, one internal note, the contract; where the quote mock runs, also the supplement that waits
 * for the customer and holds the signature back.
 */
function seedContractTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const order = ctx.order(MOCK_CONTRACT_ORDER_IDS.sent);
  const quote = ctx.quotePayload(MOCK_QUOTE_IDS.converted) ?? localQuotePayload(at);
  const contract = ctx.contractPayload(order.orderId) ?? localContractPayload(at);
  const supplement = ctx.quotePayload(MOCK_SUPPLEMENT_IDS.open);
  const quoted = office(String(quote.sentAt), "09:20");
  const asked = officeBefore(quoted, 2, "10:12");

  const c = emptyTalk(MOCK_CHAT_IDS.quoteThread, ctx.customerId, {
    subject: "Báo giá ly logo xanh",
    status: "WAITING_ON_CUSTOMER",
    createdAt: asked,
  });
  ctx.add(c);
  ctx.attach(c, "DESIGN", MOCK_CHAT_DESIGN_ID, MOCK_GREEN_CUP.designName, "APPROVED");
  ctx.attach(c, "QUOTE", MOCK_QUOTE_IDS.converted, String(quote.number), String(quote.status));
  ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
  ctx.register({
    ...dealOfOrder(order, null),
    supplementQuoteIds: [MOCK_SUPPLEMENT_IDS.open],
  });

  const say = talkWriter(ctx, c);
  say.paper("QUOTE_REQUEST", localDesignRequestPayload(asked), asked);
  say.we(
    "Chào Quý khách, thiết kế ly logo xanh đã được duyệt. Chúng tôi đang lập báo giá.",
    clock(asked, "10:40"),
  );
  say.note("Khách quen, ưu tiên giao trước 15/12. Không báo khách.", clock(asked, "10:42"));
  say.paper("QUOTE", quote, quoted, quote.status === "SENT" ? "OPEN" : "ACTED");
  const answered = clock(quoted, "14:20");
  say.customer("Phí khuôn có tính lại cho lần đặt sau không ạ?", answered);
  say.we("Dạ, phí khuôn chỉ tính một lần cho thiết kế này.", clock(answered, "14:31"));
  say.read();
  say.paper("CONTRACT", contract, workday(at, 1, "14:05"), "OPEN");
  say.we(
    "Hợp đồng ở ngay trên. Quý khách xem giúp lịch giao và ba đợt thanh toán.",
    workday(at, 1, "14:06"),
  );
  say.we("Nếu ký trên giấy, Quý khách gửi bản đã ký vào ngay đây.", workday(at, 1, "14:07"));
  if (!supplement) return;
  say.customer(
    "Quán muốn lấy thêm ly, tăng lên 80 thùng, và thêm 30 thùng túi nâu.",
    workday(at, 1, "15:20"),
  );
  say.paper("QUOTE", supplement, workday(at, 1, "16:10"), "OPEN");
  say.we(
    "Đây là báo giá cho phần lấy thêm. Quý khách chấp nhận thì hợp đồng được cập nhật theo.",
    workday(at, 1, "16:12"),
  );
}

/** The first order awaiting its money: the transfer asked for at signing, and the reminder now that it is overdue. */
function seedPaymentTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const order = ctx.order(MOCK_CONTRACT_ORDER_IDS.signed);
  const papers = papersOf(order, null, at);
  const c = emptyTalk(MOCK_CHAT_IDS.paymentThread, ctx.customerId, {
    subject: "Thanh toán ly mùa lễ hội",
    status: "WAITING_ON_CUSTOMER",
    createdAt: order.placedAt,
  });
  ctx.add(c);
  ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
  ctx.register(dealOfOrder(order, null));

  const say = talkWriter(ctx, c);
  const signed = clock(order.placedAt, "14:30");
  say.paper("PAYMENT_INFO", papers.transfer(1), signed, "SUPERSEDED");
  say.we(
    "Quý khách ghi đúng nội dung chuyển khoản để kế toán đối chiếu giúp.",
    clock(signed, "14:32"),
  );
  say.read();
  say.we(
    "Đợt này đã quá hạn. Khi nhận đủ tiền, chúng tôi xếp lịch in cho Quý khách.",
    workday(at, 1, "09:00"),
  );
  say.paper(
    "PAYMENT_REMINDER",
    { ...papers.transfer(1), reminder: true },
    workday(at, 1, "09:02"),
    "OPEN",
  );
}

/** Resolved, inside its reopen window, with a rating to give. */
function seedResolvedTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const c = emptyTalk(MOCK_CHAT_IDS.resolvedThread, ctx.customerId, {
    subject: "In logo hai màu lên ly giấy",
    status: "RESOLVED",
    general: true,
    createdAt: workday(at, 4, "09:10"),
    resolvedAt: workday(at, 2, "17:05"),
    reopenUntil: new Date(at.getTime() + 6 * DAY).toISOString(),
  });
  ctx.add(c);
  const say = talkWriter(ctx, c);
  say.customer("Ly giấy trắng 12oz in được logo hai màu không ạ?", workday(at, 4, "09:10"));
  say.we(
    "Dạ được. Quý khách đưa hình lên dự án thiết kế, hình được duyệt là chúng tôi lập báo giá.",
    workday(at, 4, "09:24"),
  );
  say.customer("Cảm ơn, mình làm ngay đây.", workday(at, 4, "09:30"));
  say.read();
  say.paper(
    "CSAT_SURVEY",
    { conversationId: c.id, scale: 5 },
    workday(at, 2, "17:05"),
    "OPEN",
    "Quý khách đánh giá cuộc trò chuyện",
  );
}

/** Closed for good, about an order that is long finished: writing again starts a new conversation. */
function seedClosedTalk(ctx: ChatSeedContext) {
  const order = ctx.order(seededMockOrderId(seededMockOrderIndex("COMPLETED")));
  const asked = clock(order.placedAt, "09:15", 3);
  const answered = clock(order.placedAt, "09:48", 3);
  const c = emptyTalk(MOCK_CHAT_IDS.closedThread, ctx.customerId, {
    subject: "Đổi địa chỉ giao hàng",
    status: "CLOSED",
    agentOnline: false,
    createdAt: asked,
    resolvedAt: answered,
    reopenUntil: clock(answered, "09:48", 7),
    csatScore: 5,
    csatSubmittedAt: clock(answered, "10:05"),
  });
  ctx.add(c);
  ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
  ctx.register(dealOfOrder(order, null));
  const say = talkWriter(ctx, c);
  say.customer("Mình muốn đổi địa chỉ giao sang kho Bình Dương.", asked, {
    deal: order.sourceQuoteId ?? order.orderId,
  });
  say.we("Dạ, chúng tôi đã cập nhật địa chỉ giao cho đơn này.", answered);
  say.read();
}

export function seedBaseConversations(ctx: ChatSeedContext) {
  seedContractTalk(ctx);
  seedPaymentTalk(ctx);
  seedResolvedTalk(ctx);
  seedClosedTalk(ctx);
}
