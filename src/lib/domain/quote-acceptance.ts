// What accepting a quote commits the customer to (kltn-docs 14 §4.1 step 4), shared by the quote page and
// the chat QUOTE card's acceptance dialog (features must not import each other), so both say the same.

/**
 * VC-16 (owner 2026-12-01): Sales alone decide the quantities. The customer accepts exactly the cartons
 * proposed, since the vehicles were estimated for them; another quantity is a change request and a new
 * revision. The sentence names the "Yêu cầu sửa" button next to "Chấp nhận báo giá" (page and card).
 */
export const QUOTE_FIXED_QUANTITIES_HINT =
  "Số thùng do Sale chốt: bạn chấp nhận đúng số thùng trên báo giá. Muốn đổi số lượng, hãy bấm Yêu cầu sửa để Sale cập nhật báo giá.";

/** BE 409 QUOTE_ACCEPTANCE_CARTONS_FIXED (HOP-DONG-API §1.6): an acceptance naming other cartons. */
export const QUOTE_CARTONS_FIXED_MESSAGE =
  "Số lượng do Sale chốt: chấp nhận đúng báo giá đã gửi, hoặc yêu cầu Sale sửa báo giá.";
