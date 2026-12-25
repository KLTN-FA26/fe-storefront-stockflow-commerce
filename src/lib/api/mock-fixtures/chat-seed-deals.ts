/**
 * Demo conversations of chat by deal, option A (contract `chat-deal-api.md`):
 *
 * - "Bộ ly quán Nhà Mình": an order whose print sample waits to be approved, one that leaves once its second part is
 *   paid, a quote to answer, messages about the design, one of a deal still in draft (the customer sees it untagged) and
 *   replies that joined their deal.
 * - "Ly và túi Trung thu": four orders, one of them on its way, and a request being priced.
 *
 * Mock layer only.
 */

import { dealOfOrder, papersOf, reachedAt, sampleOf } from "./chat-seed-order-papers";
import {
  clock,
  DAY,
  emptyTalk,
  HOUR,
  office,
  officeBefore,
  talkWriter,
  workday,
  type ChatSeedContext,
  type Payload,
} from "./chat-seed-writer";
import { MOCK_BROWN_BAG, MOCK_RED_CUP } from "./deal-goods";
import { mockSourceQuoteId, seededMockOrderId } from "./orders";
import { createMockQuoteBook, mockQuoteSeed } from "./quotes";
import { MOCK_QUOTE_IDS } from "./wf02";

export const MOCK_CHAT_DEAL_IDS = {
  /** Three deals, "Thiết kế", replies: every step of an order side by side. */
  projectThread: "c4a70000-0000-4000-8000-000000000010",
  /** Four deals. */
  manyDealsThread: "c4a70000-0000-4000-8000-000000000011",
} as const;

/** The orders of the two conversations, as the order mock numbers them. */
const ORDER = {
  /** Its second sample waits for the customer. */
  sampled: seededMockOrderId(13),
  /** Ready to leave, its second part unpaid. */
  packed: seededMockOrderId(22),
  /** On its way. */
  shipped: seededMockOrderId(14),
  older: [seededMockOrderId(15), seededMockOrderId(8), seededMockOrderId(19)],
} as const;

/** A deal's key is the id of its standard quote. */
export const MOCK_DEAL_KEYS = {
  sampled: mockSourceQuoteId(ORDER.sampled),
  packed: mockSourceQuoteId(ORDER.packed),
  quoted: MOCK_QUOTE_IDS.sent,
  /** Still being drawn up: the customer cannot see it yet. */
  draft: "5a1e0000-0000-4000-8000-0000000000d1",
  festival: [ORDER.shipped, ...ORDER.older].map(mockSourceQuoteId),
} as const;

// The design mock seeds the same two projects (`MOCK_PROJECT_IDS.cups` / `.mooncake`, pinned by chat-deals.test) and
// their requests. They are written out, not imported: the chat mock must seed even when the design mock's seed module is
// unavailable.
const CAFE = {
  id: "5a1e3300-0000-4000-8000-000000000001",
  name: "Bộ ly quán Nhà Mình",
  requestId: "d36f0e4d-7781-46b4-82aa-30fbdc088c22",
};
const FESTIVAL = {
  id: "5a1e3300-0000-4000-8000-0000000000a2",
  name: "Ly và túi Trung thu",
  requestId: "39ab7bd9-70f6-4e68-8623-359bd97d0a22",
};

const requestOf = (
  project: typeof CAFE,
  requestedAt: string,
  designs: readonly (readonly [id: string, name: string, cartons: number])[],
  fields: Payload,
): Payload => ({
  scope: "PROJECT",
  requestId: project.requestId,
  projectId: project.id,
  projectName: project.name,
  desiredDeliveryDate: new Date(Date.parse(requestedAt) + 45 * DAY).toISOString().slice(0, 10),
  requestedAt,
  lines: designs.map(([id, designName, cartons]) => ({
    designId: `7d51f000-0000-4000-8000-000000000${id}`,
    designName,
    designStatus: "APPROVED",
    customerSku: null,
    cartons,
  })),
  ...fields,
});

/** A quote's card payload: the quote mock's own, else (tests) read from the same seed. */
const quoteOf = (ctx: ChatSeedContext, quoteId: string): Payload =>
  ctx.quotePayload(quoteId) ??
  createMockQuoteBook(ctx.customerId, mockQuoteSeed(ctx.customerId, ctx.at), {
    now: () => ctx.at,
  }).cardPayload(quoteId) ??
  {};

function seedProjectTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const ago = (days: number) => new Date(at.getTime() - days * DAY).toISOString();
  const packed = ctx.order(ORDER.packed);
  const sampled = ctx.order(ORDER.sampled);
  const quote = quoteOf(ctx, MOCK_DEAL_KEYS.quoted);
  const opened = officeBefore(packed.placedAt, 9, "09:12");

  const c = emptyTalk(MOCK_CHAT_DEAL_IDS.projectThread, ctx.customerId, { createdAt: opened });
  ctx.add(c);
  ctx.attach(c, "DESIGN_PROJECT", CAFE.id, CAFE.name, "ACTIVE");
  for (const order of [packed, sampled]) {
    ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
    ctx.register(dealOfOrder(order, CAFE));
  }
  ctx.attach(c, "QUOTE", MOCK_DEAL_KEYS.quoted, String(quote.number), String(quote.status));
  const waiting = { projectId: CAFE.id, order: null, contract: null, installments: null };
  ctx.register({
    ...waiting,
    key: MOCK_DEAL_KEYS.quoted,
    quote: {
      id: MOCK_DEAL_KEYS.quoted,
      number: String(quote.number),
      status: String(quote.status),
      visible: true,
    },
    shipping: null,
    invoices: [],
  });
  ctx.register({
    ...waiting,
    key: MOCK_DEAL_KEYS.draft,
    quote: {
      id: MOCK_DEAL_KEYS.draft,
      number: "QT-20261224-0121",
      status: "DRAFT",
      visible: false,
    },
    shipping: null,
    invoices: [],
  });

  const say = talkWriter(ctx, c);
  // The first order: drawn, printed, and kept in our warehouse until its second part is paid.
  say.file(
    [
      {
        id: "a7700000-0000-4000-8000-000000000001",
        fileName: "ly-nong-nha-minh.webp",
        contentType: "image/webp",
        sizeBytes: 148_733,
        url: "/print/cup-front-account.webp",
      },
    ],
    opened,
    "Đây là hình in của quán, nhờ bên bạn xem giúp.",
    { deal: "DESIGN" },
  );
  say.we(
    "Dạ, dòng chữ dưới chân ly nằm sát mép nên chúng tôi dời lên một chút. Quý khách xem lại trong dự án.",
    clock(opened, "10:05"),
    { deal: "DESIGN" },
  );
  const first = papersOf(packed, CAFE, at);
  say.paper("QUOTE", first.quote(), officeBefore(packed.placedAt, 5, "10:20"));
  say.paper("CONTRACT", first.contract(), clock(packed.placedAt, "13:30"));
  say.paper("PAYMENT_INFO", first.transfer(1), clock(packed.placedAt, "13:31"));

  // The second: signed early, printed late.
  const second = papersOf(sampled, CAFE, at);
  say.paper("QUOTE", second.quote(), officeBefore(sampled.placedAt, 5, "10:20"));
  say.paper("CONTRACT", second.contract(), clock(sampled.placedAt, "13:30"));
  say.paper("PAYMENT_INFO", second.transfer(1), clock(sampled.placedAt, "13:31"));
  say.customer(
    "Quán đang sửa mặt bằng nên đợt này bên bạn in vào cuối năm giúp mình.",
    clock(sampled.placedAt, "14:20", 1),
    { deal: MOCK_DEAL_KEYS.sampled },
  );
  say.we(
    "Dạ, chúng tôi giữ lịch in cuối năm và gửi mẫu để Quý khách duyệt trước.",
    clock(sampled.placedAt, "14:41", 1),
    { deal: MOCK_DEAL_KEYS.sampled },
  );
  const ready = reachedAt(packed, "READY_TO_FULFILL");
  const arrived = clock(ready, "15:40");
  say.paper("PRODUCTION_PROGRESS", first.progress("ARRIVED"), arrived, "OPEN");
  say.customer(
    "Hàng cứ để ở kho giúp mình, quán mở lại thì mình trả nốt rồi nhận.",
    clock(arrived, "16:05"),
    { deal: MOCK_DEAL_KEYS.packed },
  );

  say.paper(
    "PRODUCTION_PROGRESS",
    second.progress("SAMPLE_PENDING"),
    office(ago(8), "09:00"),
    "OPEN",
  );
  const { reprinted, waiting: asked } = sampleOf(sampled, at);
  say.paper("SAMPLE_APPROVAL", reprinted, office(ago(7), "15:10"));
  say.we("Dạ, chúng tôi nâng hình trên ly kraft lên rồi in lại mẫu.", office(ago(6), "16:00"), {
    deal: MOCK_DEAL_KEYS.sampled,
  });
  const requested = office(ago(4), "16:20");
  say.paper(
    "QUOTE_REQUEST",
    requestOf(
      CAFE,
      requested,
      [
        ["201", MOCK_RED_CUP.designName, 60],
        ["202", MOCK_BROWN_BAG.designName, 30],
      ],
      {
        status: "CLOSED",
        outcome: "QUOTED",
        quoteId: MOCK_DEAL_KEYS.quoted,
        quoteNumber: quote.number,
      },
    ),
    requested,
  );

  const reminder = say.paper(
    "PAYMENT_REMINDER",
    { ...first.transfer(2), reminder: true },
    workday(at, 2, "17:00"),
    "OPEN",
  );
  say.customer("Quán sắp mở lại, trong tuần này mình chuyển nhé.", workday(at, 2, "17:21"), {
    deal: MOCK_DEAL_KEYS.packed,
    replyToId: reminder.id,
  });

  const offer = say.paper("QUOTE", quote, workday(at, 1, "08:40"), "OPEN");
  const ask = say.customer(
    "Nếu lấy 30 thùng ly trước thì đơn giá có đổi không ạ?",
    workday(at, 1, "10:12"),
    { deal: MOCK_DEAL_KEYS.quoted, replyToId: offer.id },
  );
  say.we(
    "Dạ 30 thùng vẫn 1.150 ₫/cái. Quý khách bấm yêu cầu sửa trên báo giá, chúng tôi gửi bản mới.",
    workday(at, 1, "10:26"),
    { deal: MOCK_DEAL_KEYS.quoted, replyToId: ask.id },
  );
  say.we(
    "Chúng tôi đang lập thêm báo giá ly 8oz cho quán, xong sẽ gửi tại đây.",
    workday(at, 1, "10:28"),
    { deal: MOCK_DEAL_KEYS.draft },
  );

  say.we(
    "Hình trên ly kraft đã lên đúng chỗ. Thùng mẫu cũng đang trên đường tới quán.",
    workday(at, 1, "15:18"),
    { deal: MOCK_DEAL_KEYS.sampled },
  );
  say.paper("SAMPLE_APPROVAL", asked, workday(at, 1, "15:20"), "OPEN");
  say.customer(
    "Nhìn ảnh ổn rồi. Mai có thùng mẫu mình xem lại rồi duyệt.",
    workday(at, 1, "19:42"),
    { deal: MOCK_DEAL_KEYS.sampled },
  );
  say.read();
}

function seedFestivalTalk(ctx: ChatSeedContext) {
  const { at } = ctx;
  const orders = [ORDER.shipped, ...ORDER.older].map((id) => ctx.order(id));
  const [shipped] = orders;
  if (!shipped) return;
  const papers = papersOf(shipped, FESTIVAL, at);
  const opened = officeBefore(shipped.placedAt, 6, "08:50");

  const c = emptyTalk(MOCK_CHAT_DEAL_IDS.manyDealsThread, ctx.customerId, { createdAt: opened });
  ctx.add(c);
  ctx.attach(c, "DESIGN_PROJECT", FESTIVAL.id, FESTIVAL.name, "ACTIVE");
  for (const order of [...orders].reverse()) {
    ctx.attach(c, "ORDER", order.orderId, order.orderNumber, order.status);
    ctx.register(dealOfOrder(order, FESTIVAL));
  }

  const say = talkWriter(ctx, c);
  say.customer("Quán lấy thêm ly và túi, giống lần trước ạ.", opened);
  say.we("Dạ, chúng tôi gửi báo giá theo số thùng lần trước.", clock(opened, "09:14"));
  say.paper("QUOTE", papers.quote(), officeBefore(shipped.placedAt, 5, "10:20"));
  say.paper("CONTRACT", papers.contract(), clock(shipped.placedAt, "13:30"));
  say.paper("PAYMENT_INFO", papers.transfer(1), clock(shipped.placedAt, "13:31"));
  const left = reachedAt(shipped, "SHIPPED");
  const code = `${shipped.orderNumber}-S1`;
  say.paper("ORDER_STATUS", papers.shipped(code, "HANDED_OVER", left), left, "OPEN");
  const requested = office(new Date(at.getTime() - 26 * HOUR).toISOString(), "15:02");
  say.paper(
    "QUOTE_REQUEST",
    requestOf(
      FESTIVAL,
      requested,
      [
        ["301", "Ly Trung thu", 40],
        ["302", "Túi Trung thu", 20],
      ],
      { status: "OPEN" },
    ),
    requested,
    "OPEN",
  );
  say.we("Chúng tôi đang tính giá ly và túi, xong sẽ gửi tại đây.", clock(requested, "15:20"));
  say.read();
}

/** Seeds both demo conversations and registers their deals. */
export function seedDealConversations(ctx: ChatSeedContext) {
  seedProjectTalk(ctx);
  seedFestivalTalk(ctx);
}
