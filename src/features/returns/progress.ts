import { lastDayToSendBack } from "@/lib/domain/return-window";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import {
  RETURN_NOT_REFUNDED_META,
  RETURN_STATUSES,
  RETURN_STATUS_META,
  custodyChoiceText,
  goodsReceived,
  refundOutcome,
  refusalReasonText,
  returnStatusMeta,
  type CustomerReturn,
  type ReturnStatus,
} from "@/lib/returns";

import type { ProgressStepsItem } from "@/components/storefront/progress-steps";

const said = (...lines: readonly (string | false | null | undefined)[]) =>
  lines.filter((line): line is string => Boolean(line));

const because = (request: CustomerReturn) => {
  const reason = refusalReasonText(request);
  return reason && `Lý do: ${reason}.`;
};

/**
 * Closed without a refund (WF-05 Q-4, SF-01): the reason from the fixed list and the note Sales wrote are the answer to
 * the customer's claim. Goods that came back stay the customer's, so what becomes of them is said too.
 */
function notRefunded(request: CustomerReturn): string[] {
  const refused = refundOutcome(request) === "REFUSED";
  return said(
    refused ? because(request) : "Không có khoản nào phải hoàn cho yêu cầu này.",
    request.refusalNote,
    (goodsReceived(request) || request.custodyChoice) && custodyChoiceText(request),
  );
}

/**
 * Refunded, except for a part of the goods (audit r3 RAD-1, money L-6): cartons are settled per SKU, so that part stays
 * the customer's, by the choice Sales recorded.
 */
const partlyRefunded = (request: CustomerReturn): string[] =>
  said(
    ["Một phần hàng gửi về không được hoàn tiền.", because(request)].filter(Boolean).join(" "),
    request.refusalNote,
    request.custodyChoice && custodyChoiceText(request, true),
  );

/** How the money comes back (15 §4.5): what is still owed is set off first, the accountant transfers the rest. */
function refunded(request: CustomerReturn): string[] {
  const money = (amount: number) => formatMoney(amount, request.currency ?? "VND");
  const { offsetAmount: offset, refundedAmount: paid } = request;
  return said(
    offset ? `Trừ ${money(offset)} vào đợt thanh toán còn nợ.` : null,
    paid ? `Kế toán chuyển khoản ${money(paid)} cho Quý khách.` : null,
  );
}

/** Where a return stands, in the words of its cover: the state, and under it what it means or asks for (17 §4.10). */
export function returnStanding(request: CustomerReturn): { state: string; says: string[] } {
  const { label, help } = returnStatusMeta(request);
  const outcome = refundOutcome(request);
  if (outcome === "REFUSED" || outcome === "NOTHING_TO_REFUND") {
    return { state: label, says: notRefunded(request) };
  }
  if (outcome === "REFUNDED") {
    const partly = request.custodyChoice || request.refusalReason;
    const says = [...refunded(request), ...(partly ? partlyRefunded(request) : [])];
    return { state: label, says: says.length > 0 ? says : [help] };
  }
  switch (request.status) {
    case "REQUESTED":
      // The BE approves none without a photo (RETURN_EVIDENCE_REQUIRED).
      return request.evidence?.length
        ? { state: label, says: said(help) }
        : {
            state: label,
            says: ["Chưa có ảnh nào. Chúng tôi cần ít nhất một ảnh chụp lỗi để duyệt yêu cầu."],
          };
    case "AWAITING_RETURN": {
      const lastDay = lastDayToSendBack(request.returnDeadline);
      return {
        state: lastDay ? `Gửi hàng về kho chậm nhất ${formatDate(lastDay)}` : "Gửi hàng về kho",
        says: ["Yêu cầu đã được duyệt. Quý khách ghi lên từng thùng như nhãn trong hình."],
      };
    }
    case "REJECTED":
      return { state: "Yêu cầu bị từ chối", says: said(request.rejectionReason) };
    default:
      return { state: label, says: said(help) };
  }
}

/**
 * The way of a return, as far as it goes: asked for, approved, back in the warehouse, refunded, each with its day. One that
 * was refused, withdrawn or came too late ends there and shows no steps it will never take.
 */
export function returnWay(request: CustomerReturn): ProgressStepsItem[] {
  const { status } = request;
  const steps = request.history ?? [];
  const on = (...reached: readonly string[]) => {
    const at = steps.findLast((step) => reached.includes(step.status))?.occurredAt;
    return at ? formatDate(at) : null;
  };
  const closed = request.closedAt ? formatDate(request.closedAt) : on(status);
  const approvedOn = on("AWAITING_RETURN");
  const receivedOn = request.receivedAt ? formatDate(request.receivedAt) : on("RECEIVED");

  const asked: ProgressStepsItem = {
    key: "asked",
    label: "Gửi yêu cầu",
    state: "done",
    detail: formatDate(request.requestedAt),
  };
  const approved: ProgressStepsItem = {
    key: "approved",
    label: "Duyệt",
    state: status === "REQUESTED" ? "current" : "done",
    detail: approvedOn,
  };
  const ended = (key: string, label: string): ProgressStepsItem => ({
    key,
    label,
    state: "done",
    detail: closed,
  });

  if (status === "UNKNOWN") return [];
  if (status === "REJECTED") return [asked, ended("rejected", "Từ chối")];
  if (status === "CANCELLED") {
    return [asked, ...(approvedOn ? [approved] : []), ended("withdrawn", "Quý khách rút yêu cầu")];
  }
  if (status === "EXPIRED") return [asked, approved, ended("expired", "Quá hạn gửi hàng")];

  const awaited = status === "AWAITING_RETURN";
  const outcome = refundOutcome(request);
  return [
    asked,
    approved,
    // Some returns are refunded on the photos alone: the goods are never asked for.
    ...(request.returnRequired === false
      ? []
      : [
          {
            key: "received",
            label: "Kho nhận hàng",
            state: status === "REQUESTED" ? "todo" : awaited ? "current" : "done",
            detail: status === "REQUESTED" || awaited ? null : receivedOn,
          } as const,
        ]),
    {
      key: "refunded",
      // Settled here is the approval; the transfer that follows is told by the order (`?tab=payments`).
      label:
        outcome === null
          ? "Hoàn tiền"
          : outcome === "REFUNDED"
            ? "Duyệt hoàn tiền"
            : "Không hoàn tiền",
      state:
        status === "RESOLVED" ? "done" : status === "REQUESTED" || awaited ? "todo" : "current",
      detail: status === "RESOLVED" ? closed : null,
    },
  ];
}

/**
 * A step of the history in the customer's words. The RESOLVED step of a return closed with no money reads as such, never
 * "Được hoàn tiền" (SF-01); a step newer than this FE keeps neutral wording.
 */
export function historyLabel(status: string, request: CustomerReturn): string {
  if (!(RETURN_STATUSES as readonly string[]).includes(status)) {
    return RETURN_STATUS_META.UNKNOWN.label;
  }
  const outcome = status === "RESOLVED" ? refundOutcome(request) : null;
  return outcome !== null && outcome !== "REFUNDED"
    ? RETURN_NOT_REFUNDED_META.label
    : RETURN_STATUS_META[status as ReturnStatus].label;
}
