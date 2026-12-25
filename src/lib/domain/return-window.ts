import { vnDayOf } from "@/lib/format/date";

/**
 * Hạn đổi / trả của đơn đã giao (kltn-docs 17 §4.6 bước 21, BR-RMA-001): BE `ReturnPolicy.endOfDays`
 * — ngày giao theo lịch Việt Nam + N ngày trọn, hết lúc 0 giờ (giờ VN) ngày kế tiếp. N là thời hạn
 * khiếu nại hợp đồng ghi (`returnWindowDays`, WF-05 TH-1), không có thì 7 ngày cấu hình của BE.
 */

const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;
/** BE `stockflow.order.return-window-days`. */
export const RETURN_WINDOW_DAYS = 7;

/** Thời điểm hết hạn đổi / trả (0 giờ giờ VN của ngày thứ 8 sau ngày giao). */
export function returnWindowEnd(deliveredAtIso: string, days = RETURN_WINDOW_DAYS): Date {
  const local = Date.parse(deliveredAtIso) + VN_OFFSET_MS;
  const startOfLocalDay = Math.floor(local / DAY_MS) * DAY_MS;
  return new Date(startOfLocalDay + (days + 1) * DAY_MS - VN_OFFSET_MS);
}

/** Ngày cuối còn đổi / trả được (ngày trước thời điểm hết hạn), dạng ISO giờ VN. */
export function lastReturnDay(deliveredAtIso: string, days = RETURN_WINDOW_DAYS): Date {
  return new Date(returnWindowEnd(deliveredAtIso, days).getTime() - 1);
}

/**
 * The last day an approved return may still reach the warehouse. The BE sends the instant that day is over
 * (`ReturnPolicy.returnDeadlineFrom`), which already reads as the next day: shown as it stands, it promises a day too many.
 */
export const lastDayToSendBack = (deadline: string | null | undefined): string | null =>
  deadline ? vnDayOf(new Date(Date.parse(deadline) - 1)) : null;
