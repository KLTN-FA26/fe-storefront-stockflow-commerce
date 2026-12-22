import { SITE_PAGES } from "@/constants/site-pages";

/**
 * Every figure and link target the home page states, in one place, each with where the system keeps it. The content
 * pages (branch feat/site-content-landing) carry the same figures: when the two branches meet, this file and the
 * shared facts module must become one. Sources use the script's shorthand: yml = BE `application.yml`, kd NN =
 * kltn-docs `docs/ecommerce/NN-*`.
 */

/** Pages a visitor reads without signing in, from the site's own list of them. */
export const LANDING_LINKS = {
  process: SITE_PAGES.orderProcess.href,
  verifyContract: `${SITE_PAGES.orderProcess.href}#xac-minh`,
  about: SITE_PAGES.about.href,
  products: SITE_PAGES.products.href,
  printMethods: SITE_PAGES.printMethods.href,
  designGuide: SITE_PAGES.designGuide.href,
  terms: SITE_PAGES.terms.href,
  payment: SITE_PAGES.payment.href,
  cancellation: SITE_PAGES.cancellation.href,
  returns: SITE_PAGES.returns.href,
  faq: SITE_PAGES.faq.href,
} as const;

export const LANDING_FACTS = {
  /** yml:853 */
  quoteValidDays: 14,
  /** yml:872 */
  contractSigningDays: 7,
  /** kd14:502 */
  otpMinutes: 10,
  /** yml:858; Sales may change it per contract */
  freeSampleRounds: 2,
  /** yml:862 */
  quantityTolerancePercent: 5,
  /** yml:863 */
  printWarrantyMonths: 6,
  /** `ReturnPolicy.java:53`, kd17:402 */
  defectReportDays: 7,
  defectPhotosMax: 10,
  /** BE baseline.sql:8924 */
  imageMinDpi: 300,
  /** yml:554-558 */
  chatHours: "thứ Hai đến thứ Bảy, 08:00 đến 17:30",
  /** yml:560 */
  firstReplyMinutes: 15,
} as const;

/**
 * The contract's figures no stage of the journey tells (stages.ts), by what they weigh for a buyer: the first leads the
 * section, the next two stand under it, the last two are the smallest.
 */
export const TERMS_LEDGER: readonly {
  figure: string;
  /** What it counts; empty where the figure carries its own sign. */
  unit: string;
  text: string;
  href: string;
  linkLabel: string;
}[] = [
  {
    figure: `${LANDING_FACTS.printWarrantyMonths}`,
    unit: "tháng",
    text: "Bảo hành chất lượng in kể từ ngày giao hàng.",
    href: LANDING_LINKS.terms,
    linkLabel: "Điều khoản giao dịch",
  },
  {
    figure: "0",
    unit: "đồng",
    text: "Phí hủy đơn hàng trước khi sản xuất hàng loạt. Số tiền đã thanh toán được hoàn lại toàn bộ.",
    href: LANDING_LINKS.cancellation,
    linkLabel: "Hủy đơn hàng",
  },
  {
    figure: `${LANDING_FACTS.defectReportDays}`,
    unit: "ngày",
    text: `Thời hạn khiếu nại hàng in sai, hư hỏng hoặc giao sai, kể từ ngày giao hàng, kèm từ 1 đến ${LANDING_FACTS.defectPhotosMax} ảnh. Không nhận trả hàng do thay đổi ý định.`,
    href: LANDING_LINKS.returns,
    linkLabel: "Trả hàng và khiếu nại",
  },
  {
    figure: "3",
    unit: "mốc",
    text: "Thanh toán khi ký, trước và sau khi giao hàng. Thanh toán sau giao hàng cần được duyệt hạn mức công nợ.",
    href: LANDING_LINKS.payment,
    linkLabel: "Thanh toán",
  },
  {
    figure: `±${LANDING_FACTS.quantityTolerancePercent}%`,
    unit: "",
    text: "Dung sai số lượng thực giao. Khi giao thiếu, tính trên số thùng của từng lần giao hàng.",
    href: LANDING_LINKS.terms,
    linkLabel: "Điều khoản giao dịch",
  },
];
