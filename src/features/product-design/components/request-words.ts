import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { ANSWERED } from "./quote-request-status";

import type { ProjectQuoteRequest } from "../types";

/** It ended without a quote: dropped by us, or withdrawn by the customer. */
export const isPastRequest = ({ status, closedOutcome }: ProjectQuoteRequest) =>
  status === "CLOSED" && !ANSWERED.has(closedOutcome ?? "");

/**
 * Why we closed it without a quote. A merge ask turned down goes on as a request of its own, or closes at that same moment
 * where its address has one open already: then the reason is the one the merge was declined for.
 */
const reasonOf = ({ closeReason, closedAt, merge }: ProjectQuoteRequest) =>
  closeReason ??
  (merge?.state === "DECLINED" && merge.decidedAt === closedAt ? merge.declineReason : null);

/**
 * Taken back by the customer: emptied, which the BE closes in nobody's name, or a merge ask they closed. No one gives a
 * reason for either.
 */
const isWithdrawn = (request: ProjectQuoteRequest) =>
  !reasonOf(request) && (!request.closedOutcome || request.merge?.state === "WITHDRAWN");

/** We closed it without a quote. One the customer took back themselves is nothing to tell them. */
export const isTurnedDown = (request: ProjectQuoteRequest) =>
  isPastRequest(request) && !isWithdrawn(request);

/** How one that ended without a quote ended. */
function requestEnded(request: ProjectQuoteRequest): string {
  if (isWithdrawn(request)) return "Quý khách đã rút yêu cầu này.";
  const why = reasonOf(request);
  return why ? `Lý do: ${why}` : "Yêu cầu này đóng mà không có báo giá.";
}

/** Sent back to the customer after it was asked for: the quote waits for them, not for us. */
export const isLineReturned = ({
  designStatus,
  returnReason,
}: ProjectQuoteRequest["lines"][number]) => designStatus === "DRAFT" && !!returnReason;

const returnedOf = ({ lines }: ProjectQuoteRequest) => lines.filter(isLineReturned).length;

const ONCE_APPROVED = "Báo giá được lập khi mọi bản đã duyệt.";

/** What a request waits for, or how it ended, in a sentence or two under its state. */
export function requestSays(request: ProjectQuoteRequest): string {
  const { status, approvedCount, lineCount, merge } = request;
  if (isPendingMergeAsk(request)) {
    const quote = merge?.quoteNumber ? `báo giá ${merge.quoteNumber}` : "báo giá đang làm";
    return `Quý khách xin thêm các bản này vào ${quote}.`;
  }
  if (isPastRequest(request)) return requestEnded(request);
  const returned = returnedOf(request);
  if (returned > 0) return `Quý khách sửa lại ${formatNumber(returned)} bản. ${ONCE_APPROVED}`;
  if (status === "OPEN" && approvedCount < lineCount)
    return `Đã duyệt ${formatNumber(approvedCount)}/${formatNumber(lineCount)} bản. ${ONCE_APPROVED}`;
  return "Báo giá sẽ hiện tại trang này để Quý khách xem, chấp nhận hoặc yêu cầu sửa.";
}

/** The days it was asked for, one after another when it comes in several deliveries. */
export function wantedDays({
  desiredDeliveryDate,
  desiredDeliveryDates,
  desiredBatchCount,
}: ProjectQuoteRequest): string[] {
  const dates = desiredDeliveryDates ?? [];
  if (dates.length > 1) return dates.map((day, index) => `Đợt ${index + 1}: ${formatDate(day)}`);
  const day = dates[0] ?? desiredDeliveryDate;
  return [
    ...(day ? [formatDate(day)] : []),
    ...(desiredBatchCount == null ? [] : [`Chia ${formatNumber(desiredBatchCount)} đợt giao`]),
  ];
}

/**
 * The one thing worth knowing of a request in a list, beside its state: how it ended, what it waits for, else when it is
 * wanted.
 */
export function requestNote(request: ProjectQuoteRequest): string | null {
  const { status, approvedCount, lineCount, desiredDeliveryDate, desiredDeliveryDates } = request;
  if (isPastRequest(request)) return requestEnded(request);
  const returned = returnedOf(request);
  if (returned > 0) return `Quý khách sửa lại ${formatNumber(returned)} bản`;
  if (status === "OPEN" && approvedCount < lineCount)
    return `Đã duyệt ${formatNumber(approvedCount)}/${formatNumber(lineCount)} bản`;
  const day = desiredDeliveryDates?.[0] ?? desiredDeliveryDate;
  return day ? `Ngày giao mong muốn ${formatDate(day)}` : null;
}
