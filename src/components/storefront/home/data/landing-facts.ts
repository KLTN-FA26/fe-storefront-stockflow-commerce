import { SITE_PAGES } from "@/constants/site-pages";
import { FACTS } from "@/content/facts";

/** Pages the home page leads to from what it says; a visitor reads them without signing in. */
export const LANDING_LINKS = {
  products: SITE_PAGES.products.href,
  terms: SITE_PAGES.terms.href,
  cancellation: SITE_PAGES.cancellation.href,
  returns: SITE_PAGES.returns.href,
  faq: SITE_PAGES.faq.href,
} as const;

export interface TermsRow {
  /** The moment of the order it counts from. */
  from: "Từ khi ký hợp đồng" | "Từ khi sản xuất hàng loạt" | "Từ ngày giao hàng";
  figure: string;
  /** What it counts; empty where the figure carries its own sign. */
  unit: string;
  /** What it is; leads to the page that says all of it. */
  name: string;
  /** The condition it holds under: a figure alone promises more than the contract does. */
  text: string;
  href: string;
}

/**
 * The contract's figures no stage of the journey tells (stages.ts), in the order they hold. The last two both count
 * from the delivery.
 */
export const TERMS_LEDGER: readonly TermsRow[] = [
  {
    from: "Từ khi ký hợp đồng",
    figure: "0",
    unit: "đồng",
    name: "Phí hủy đơn hàng",
    text: "Trước khi sản xuất hàng loạt. Số tiền đã thanh toán được hoàn lại toàn bộ.",
    href: LANDING_LINKS.cancellation,
  },
  {
    from: "Từ khi sản xuất hàng loạt",
    figure: `±${FACTS.tolerancePercent}%`,
    unit: "",
    name: "Dung sai số lượng",
    text: "Chênh lệch cho phép so với số lượng đặt. Khi giao thiếu, mức này tính trên số thùng của từng lần giao hàng.",
    href: `${LANDING_LINKS.returns}#giao-thieu`,
  },
  {
    from: "Từ ngày giao hàng",
    figure: `${FACTS.returnWindowDays}`,
    unit: "ngày",
    name: "Thời hạn khiếu nại",
    text: `Kể từ ngày giao, cho hàng in sai, hư hỏng hoặc giao sai, kèm từ 1 đến ${FACTS.returnPhotosMax} ảnh. Không nhận trả hàng do thay đổi ý định.`,
    href: LANDING_LINKS.returns,
  },
  {
    from: "Từ ngày giao hàng",
    figure: `${FACTS.warrantyMonths}`,
    unit: "tháng",
    name: "Bảo hành chất lượng in",
    text: "Bản in không bong tróc, không lem mực khi sử dụng thông thường và bảo quản nơi khô ráo, tránh ánh nắng trực tiếp.",
    href: `${LANDING_LINKS.returns}#bao-hanh`,
  },
];
