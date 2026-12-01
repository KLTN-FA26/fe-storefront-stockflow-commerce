// What accepting a quote commits the customer to (kltn-docs 14 §4.1 step 4), shared by the quote page and
// the chat QUOTE card's acceptance dialog (features must not import each other), so both say the same.

/**
 * VC-16 (owner 2026-12-01): Sales alone decide the quantities. The customer accepts exactly the cartons
 * proposed, since the vehicles were estimated for them; another quantity is a change request and a new
 * revision.
 */
export const QUOTE_FIXED_QUANTITIES_NOTE =
  "Số thùng do Sale chốt: bạn chấp nhận đúng số thùng trên báo giá.";

/** A sentence whose `action` words are the control that opens the change request (HOP-DONG-API §6). */
export interface ChangeRequestHint {
  before: string;
  action: string;
  after: string;
}

/**
 * VC-16 and VC-8: another quantity, or another delivery address when the quote has one, is a change
 * request; Sales update the quote and price the shipping again.
 */
export function quoteChangeRequestHint(withAddress: boolean): ChangeRequestHint {
  return {
    before: withAddress
      ? "Muốn đổi số lượng hoặc địa chỉ giao, hãy bấm "
      : "Muốn đổi số lượng, hãy bấm ",
    action: "Yêu cầu sửa",
    after: " để Sale cập nhật báo giá và tính lại phí vận chuyển.",
  };
}

/** BE 409 QUOTE_ACCEPTANCE_CARTONS_FIXED (HOP-DONG-API §1.6): an acceptance naming other cartons. */
export const QUOTE_CARTONS_FIXED_MESSAGE =
  "Số lượng do Sale chốt: chấp nhận đúng báo giá đã gửi, hoặc yêu cầu Sale sửa báo giá.";
