import { PRINT_SAMPLE_LABELS as SAMPLE_LABELS } from "@/constants/print-samples";
/**
 * Vietnamese labels and tones for the chat's statuses (kltn-docs 16 §5, plan B.0.1 and B.7). A
 * value the table does not know keeps a neutral label instead of showing the BE's enum name.
 */

import { QUOTE_MERGE_LABELS } from "@/constants/quote-merge";
import { QUOTE_REQUEST_LABELS } from "@/constants/quote-request";

import { QUOTE_CARTONS_FIXED_MESSAGE } from "@/lib/domain/quote-acceptance";
import {
  CONTRACT_STATUS,
  QUOTE_STATUS,
  installmentStatusOf,
  milestoneLabelOf,
  statusMetaOf as meta,
  type StatusMeta,
} from "@/lib/domain/status-map";

export type { StatusMeta };

/**
 * ConversationStatus as the customer reads it (chat overhaul D1, customer column): every label says who or what the
 * conversation waits on, in the customer's words (no "nội bộ" or "chuyển cấp"). Tones are the customer's, not the back
 * office's: nothing here is a problem the customer must worry about, so no status is red; a wait on others reads info or
 * neutral, and only the customer's own turn is amber.
 */
const CONVERSATION_STATUS: Record<string, StatusMeta> = {
  NEW: { label: "Đang tìm người phụ trách", tone: "neutral" },
  QUEUED: { label: "Chờ người phụ trách", tone: "info" },
  ASSIGNED: { label: "Chờ chúng tôi trả lời", tone: "info" },
  ACTIVE: { label: "Đang trao đổi", tone: "positive" },
  WAITING_ON_CUSTOMER: { label: "Chờ Quý khách trả lời", tone: "warning" },
  WAITING_ON_INTERNAL: { label: "Đang hỏi thêm để trả lời Quý khách", tone: "info" },
  ESCALATED: { label: "Quản lý đang xem xét", tone: "info" },
  RESOLVED: { label: "Đã giải quyết", tone: "positive" },
  REOPENED: { label: "Đã mở lại, chờ chúng tôi trả lời", tone: "info" },
  AUTO_CLOSED: { label: "Đã đóng vì chưa nhận được trả lời", tone: "muted" },
  CLOSED: { label: "Đã đóng", tone: "muted" },
};
/** D1 derived row: CLOSED with `mergedIntoId`. */
export const MERGED_STATUS: StatusMeta = {
  label: "Đã gộp vào cuộc trò chuyện khác",
  tone: "muted",
};

export const conversationStatusMeta = (status: string) =>
  meta(CONVERSATION_STATUS, status, "Đang trao đổi");

/** The status a conversation shows: merged before anything else (D7), else its own status (D1). */
export const conversationStatusOf = (conversation: {
  status: string;
  mergedIntoId?: string | null | undefined;
}) => (conversation.mergedIntoId ? MERGED_STATUS : conversationStatusMeta(conversation.status));

/** An answer in words is awaited, whatever the paper: the same wait has the same name everywhere. */
export const ANSWER_AWAITED = "Chờ Quý khách trả lời";

/**
 * BE `waitingOn` in the customer's words (D12.1, §5). Only the phrase that adds to the status label is shown: an
 * ACTIVE conversation whose last customer message is unanswered reads "Chờ chúng tôi trả lời".
 */
const WAITING_ON: Record<string, string> = {
  SALES_CLAIM: "Chờ người phụ trách",
  SALES: "Chờ chúng tôi trả lời",
  CUSTOMER: ANSWER_AWAITED,
  INTERNAL: "Đang hỏi thêm để trả lời Quý khách",
  SUPERVISOR: "Quản lý đang xem xét",
};
export const waitingOnText = (waitingOn: string | null | undefined): string | null =>
  (waitingOn ? WAITING_ON[waitingOn] : undefined) ?? null;

/** Every card BE `ChatCardKind` can post, named as its paper is headed. */
const CARD_KIND: Readonly<Record<string, string>> = {
  QUOTE_REQUEST: "Yêu cầu báo giá",
  QUOTE: "Báo giá",
  CONTRACT: "Hợp đồng",
  PAYMENT_INFO: "Phiếu chuyển khoản",
  PAYMENT_REMINDER: "Nhắc thanh toán",
  SAMPLE_APPROVAL: "Mẫu in",
  INVOICE: "Hóa đơn",
  ORDER_STATUS: "Giao hàng",
  PRODUCTION_PROGRESS: "Tiến độ sản xuất",
  CANCELLATION_REQUEST: "Yêu cầu hủy đơn",
  RETURN_REQUEST: "Yêu cầu trả hàng",
  DELIVERY_FAILURE: "Giao hàng chưa thành công",
  DELIVERY_SHORTFALL: "Giao thiếu hàng",
  CSAT_SURVEY: "Đánh giá",
};
export const cardKindLabel = (kind: string | null | undefined) =>
  (kind ? CARD_KIND[kind] : undefined) ?? "Chứng từ";

const CONTEXT_KIND: Record<string, string> = {
  PRODUCT: "Sản phẩm",
  VARIANT: "Sản phẩm",
  CUSTOMER_SKU: "Sản phẩm",
  DESIGN: "Bản thiết kế",
  DESIGN_PROJECT: "Dự án thiết kế",
  QUOTE: "Báo giá",
  ORDER: "Đơn hàng",
  CONTRACT: "Hợp đồng",
  // Staff document: never listed (SF-UX-26); in the customer's word wherever its name still shows.
  PRODUCTION_ORDER: "Đơn sản xuất",
  EINVOICE: "Hóa đơn",
};
export const contextKindLabel = (kind: string) => CONTEXT_KIND[kind] ?? "Chứng từ";

/** Design status on a quote request card (16 §4.2): chờ duyệt / đã duyệt / bị trả lại. */
const DESIGN_STATUS: Record<string, StatusMeta> = {
  SALES_REVIEW: { label: "Chờ chúng tôi xem", tone: "warning" },
  PENDING_REVIEW: { label: "Chờ duyệt kỹ thuật", tone: "warning" },
  APPROVED: { label: "Đã duyệt", tone: "positive" },
  DRAFT: { label: "Bị trả lại", tone: "danger" },
  ARCHIVED: { label: "Đã xóa", tone: "muted" },
};
/** A DRAFT design on a request card was returned (with `returnReason`); without one it is a draft. */
export const designStatusMeta = (status: string, returned: boolean) =>
  status === "DRAFT" && !returned
    ? { label: "Bản nháp", tone: "neutral" as const }
    : meta(DESIGN_STATUS, status, "Đang cập nhật");

const REQUEST_STATUS: Record<string, StatusMeta> = {
  OPEN: { label: "Đang chờ báo giá", tone: "info" },
  CLOSED: { label: "Đã đóng", tone: "muted" },
};
/**
 * Working a price out closes the request on the BE, and drawing the quote up does, while it may still be Sales' draft:
 * "Đã đóng" would read as Sales having dropped it, so a request that is answered (outcome QUOTED) says how far its quote
 * is. Only a request closed without one is "Đã đóng".
 */
const QUOTE_DRAWN_UP: StatusMeta = { label: "Đã lập báo giá", tone: "info" };
const QUOTE_BEING_DRAWN: StatusMeta = { label: "Đang soạn báo giá", tone: "info" };
export function requestStatusMeta(
  status: string | null | undefined,
  quoteId?: string | null,
  outcome?: string | null,
): StatusMeta {
  if (quoteId) return QUOTE_DRAWN_UP;
  if (outcome === "QUOTED") return QUOTE_BEING_DRAWN;
  return meta(REQUEST_STATUS, status, "Đang chờ báo giá");
}

/** A request that is a merge ask (flow audit §4): waiting for Sales, or merged into the quote. */
const MERGE_STATUS: Record<string, StatusMeta> = {
  PENDING: { label: QUOTE_MERGE_LABELS.statusWaiting, tone: "info" },
  ABSORBED: { label: QUOTE_MERGE_LABELS.statusMerged, tone: "positive" },
};
export const mergeRequestStatusMeta = (mergeState: string | null | undefined): StatusMeta | null =>
  (mergeState && MERGE_STATUS[mergeState]) || null;

/** Quote, contract and installment statuses and milestones: the shared map the pages read too. */
export const quoteStatusMeta = (status: string) => meta(QUOTE_STATUS, status, "Báo giá");

export const contractStatusMeta = (status: string) => meta(CONTRACT_STATUS, status, "Hợp đồng");

/** A SENT contract whose signed copy the customer already sent in the chat: it has yet to be recorded (SF-UX-24). */
export const SIGNED_COPY_SENT: StatusMeta = { label: "Chờ chúng tôi xác nhận", tone: "info" };

export const installmentStatusMeta = (
  status: string | null | undefined,
  overdue: boolean,
  dueDate?: string | null | undefined,
) => installmentStatusOf(status, overdue, dueDate);

export const milestoneLabel = (milestone: string) => milestoneLabelOf(milestone);

/** ORDER_STATUS card: what happened to a shipment (BE shipmentChanged), in the words of the order's own page. */
const SHIPMENT_STATUS: Record<string, StatusMeta> = {
  HANDED_OVER: { label: "Đang trên đường giao", tone: "info" },
  DELIVERED: { label: "Đã giao", tone: "positive" },
  DELIVERY_FAILED: { label: "Chưa giao được", tone: "danger" },
};
/** Which trip of its order a shipment is ("SO-20261205-900004-S2" is the second); null where its code does not say. */
export const tripOf = (code: string | null | undefined): string | null => {
  const seq = /-S0*(\d+)$/.exec(code ?? "")?.[1];
  return seq ? `lần ${seq}` : null;
};

export const shipmentStatusMeta = (status: string) =>
  meta(SHIPMENT_STATUS, status, "Cập nhật giao hàng");

/** SAMPLE_APPROVAL card: the round of print samples waiting for the customer's answer. */
const SAMPLE_STATUS: Record<string, StatusMeta> = {
  NEEDS_MEDIA: { label: SAMPLE_LABELS.status.NEEDS_MEDIA, tone: "info" },
  WAITING: { label: "Chờ Quý khách duyệt", tone: "warning" },
  APPROVED: { label: "Đã duyệt", tone: "positive" },
  REPRINT_REQUESTED: { label: "Đã yêu cầu in lại", tone: "info" },
};
export const sampleStatusMeta = (status: string) => meta(SAMPLE_STATUS, status, "Mẫu in");

/** A card that no longer waits for anyone (plan B.7): what replaces its own status badge. */
const CLOSED_CARD_STATE: Record<string, StatusMeta> = {
  SUPERSEDED: { label: "Đã thay bằng bản mới", tone: "muted" },
  EXPIRED: { label: "Hết hiệu lực", tone: "muted" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
  // BE closes a card (e.g. a sample round whose production order stopped) without touching its payload.
  CLOSED: { label: "Đã đóng", tone: "muted" },
};
export const closedCardMeta = (state: string): StatusMeta | null =>
  CLOSED_CARD_STATE[state] ?? null;

/** BE refusals the chat words itself; every other 4xx shows the BE's Vietnamese `message`. */
export const CHAT_MESSAGE_BY_CODE: Record<string, string> = {
  CHAT_CONTEXT_NOT_FOUND:
    "Không tìm thấy nội dung này trong tài khoản của Quý khách. Quý khách vẫn có thể nhắn cho chúng tôi mà không gắn nội dung nào.",
  CHAT_CONVERSATION_NOT_FOUND: "Không tìm thấy cuộc trò chuyện này trong tài khoản của Quý khách.",
  CHAT_CONVERSATION_ENDED:
    "Cuộc trò chuyện đã kết thúc. Quý khách hãy mở lại để nhắn tiếp cho chúng tôi.",
  // D2: the cap on open general conversations; the screen lists the open ones from `details.openConversationIds`.
  CHAT_TOO_MANY_OPEN_CONVERSATIONS:
    "Quý khách đang có đủ số cuộc trò chuyện chưa xong. Hãy tiếp tục một trong số đó.",
  // VC-16: as on the quote page.
  QUOTE_ACCEPTANCE_CARTONS_FIXED: QUOTE_CARTONS_FIXED_MESSAGE,
  QUOTE_BEING_REVISED: QUOTE_REQUEST_LABELS.beingRevised,
  // Chat by deal: the deal is not (or no longer) one the customer sees; the quoted message is gone.
  CHAT_DEAL_NOT_FOUND: "Giao dịch này không còn hiển thị với Quý khách. Hãy bỏ gắn rồi gửi lại.",
  CHAT_MESSAGE_NOT_FOUND: "Không tìm thấy tin nhắn này.",
};
