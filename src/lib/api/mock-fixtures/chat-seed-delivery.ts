/**
 * The demo conversation of a delivery that does not go smoothly, told from the very rows its order's page reads
 * (`order-rough.ts`): the first batch three cartons short, the second brought back because nobody was there. Both wait
 * for the customer's word.
 *
 * Mock layer only.
 */

import { dealOfOrder, papersOf, reachedAt } from "./chat-seed-order-papers";
import { clock, emptyTalk, talkWriter, type ChatSeedContext } from "./chat-seed-writer";
import { MOCK_ROUGH_ORDER_ID, roughSchedule, roughShortfallCards } from "./order-rough";

export const MOCK_CHAT_DELIVERY_ID = "c4a70000-0000-4000-8000-000000000012";

export function seedDeliveryConversation(ctx: ChatSeedContext): void {
  const order = ctx.order(MOCK_ROUGH_ORDER_ID);
  const [first, second] = order.shipments ?? [];
  const [failure] = order.deliveryFailures ?? [];
  if (!first?.outcomeAt || !second?.outcomeAt || !failure) return;
  const [came, missed] = [first.outcomeAt, second.outcomeAt];
  // The order's days are fixed, in December 2026: on an earlier clock (tests) there is nothing to tell yet.
  if (Date.parse(missed) > ctx.at.getTime()) return;

  const opened = clock(order.placedAt, "08:50", -3);
  const c = emptyTalk(MOCK_CHAT_DELIVERY_ID, ctx.customerId, {
    status: "WAITING_ON_CUSTOMER",
    createdAt: opened,
  });
  ctx.add(c);
  ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
  const deal = dealOfOrder(order, null);
  ctx.register({
    ...deal,
    shipping: {
      shipments: deal.shipping?.shipments ?? [],
      deliveryBatches: roughSchedule.batches.length,
    },
  });

  const papers = papersOf(order, null, ctx.at);
  const say = talkWriter(ctx, c);
  say.customer(
    "Quán cần 60 thùng ly đỏ và 20 thùng túi nâu, chia hai đợt giao trước Noel ạ.",
    opened,
  );
  say.we(
    "Dạ, chúng tôi xếp đợt 1 ngày 21, đợt 2 ngày 23. Báo giá gửi Quý khách trong sáng nay.",
    clock(opened, "09:06"),
  );
  say.paper("QUOTE", papers.quote(), clock(opened, "10:20"));
  say.paper("CONTRACT", papers.contract(), clock(order.placedAt, "13:30"));
  say.paper("PAYMENT_INFO", papers.transfer(1), clock(order.placedAt, "13:31"));
  const ready = reachedAt(order, "READY_TO_FULFILL");
  say.paper("PRODUCTION_PROGRESS", papers.progress("ARRIVED"), ready, "OPEN");
  say.customer(
    "Đợt 2 cho mình dời sang ngày 24 nhé, kho của quán đang chật.",
    clock(ready, "10:10", 1),
  );
  say.we("Dạ được, chúng tôi dời đợt 2 sang ngày 24.", clock(ready, "10:25", 1));

  say.paper(
    "ORDER_STATUS",
    papers.shipped(first.shipmentCode, "DELIVERED", came),
    came,
    "SUPERSEDED",
  );
  say.customer(
    "Mình đếm lại thấy thiếu 3 thùng ly, tài xế có ghi vào biên bản rồi ạ.",
    clock(came, "10:42"),
  );
  say.paper("DELIVERY_SHORTFALL", { ...roughShortfallCards[0] }, clock(came, "14:05"), "OPEN");
  say.we(
    "Dạ, chúng tôi đã nhận biên bản. Quý khách chọn giúp một trong ba cách ở trên.",
    clock(came, "14:08"),
  );
  say.read();

  say.paper(
    "ORDER_STATUS",
    papers.shipped(second.shipmentCode, "DELIVERY_FAILED", missed),
    missed,
    "SUPERSEDED",
  );
  say.paper(
    "DELIVERY_FAILURE",
    {
      caseId: "dfc00000-0000-4000-8000-000000000001",
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      shipmentCode: failure.shipmentCode,
      status: failure.state,
      awaitingReceipt: false,
      dueAt: failure.replyDueOn ?? null,
      reasonCode: second.failureReason ?? null,
      currency: order.currency,
    },
    missed,
    "OPEN",
  );
  say.we(
    "Xe tới lúc 9 giờ 35 nhưng quán đóng cửa, hàng đã về lại kho. Quý khách muốn nhận ngày nào ạ?",
    clock(missed, "10:05"),
  );
}
