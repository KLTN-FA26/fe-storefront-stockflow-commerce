/**
 * Every figure and link target the home page states, in one place, each with where the system keeps it. The content
 * pages (branch feat/site-content-landing) carry the same figures: when the two branches meet, this file and the
 * shared facts module must become one. Sources use the script's shorthand: yml = BE `application.yml`, kd NN =
 * kltn-docs `docs/ecommerce/NN-*`.
 */

/** Pages a visitor reads without signing in (SO-DO-TRANG.md); they come from the content branch. */
export const LANDING_LINKS = {
  process: "/quy-trinh-dat-hang",
  verifyContract: "/quy-trinh-dat-hang#xac-minh",
  about: "/gioi-thieu",
  products: "/san-pham",
  printMethods: "/phuong-phap-in",
  designGuide: "/huong-dan-thiet-ke",
  terms: "/dieu-khoan",
  payment: "/thanh-toan",
  cancellation: "/thanh-toan#huy-don",
  returns: "/doi-tra-khieu-nai",
  faq: "/cau-hoi-thuong-gap",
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

/** What the legal-entity slot shows; filled by the seller-profile module of the content branch, absent until then. */
export interface SellerProfile {
  legalName: string;
  taxCode?: string | undefined;
  address?: string | undefined;
}

/** The numbered terms of section 7, in the order a deal meets them. */
export const TERMS_LEDGER: readonly {
  figure: string;
  text: string;
  href: string;
  linkLabel: string;
}[] = [
  {
    figure: `${LANDING_FACTS.quoteValidDays} ngày`,
    text: "Báo giá có hiệu lực kể từ ngày gửi.",
    href: LANDING_LINKS.process,
    linkLabel: "Quy trình",
  },
  {
    figure: `${LANDING_FACTS.contractSigningDays} ngày`,
    text: "Thời gian bạn có để ký hợp đồng, kể từ khi nhận.",
    href: LANDING_LINKS.process,
    linkLabel: "Quy trình",
  },
  {
    figure: `${LANDING_FACTS.freeSampleRounds} vòng`,
    text: "Hai vòng mẫu in đầu không tính phí.",
    href: LANDING_LINKS.designGuide,
    linkLabel: "Hướng dẫn thiết kế",
  },
  {
    figure: `±${LANDING_FACTS.quantityTolerancePercent}%`,
    text: "Số lượng giao được lệch tối đa so với hợp đồng.",
    href: LANDING_LINKS.terms,
    linkLabel: "Điều khoản",
  },
  {
    figure: `${LANDING_FACTS.printWarrantyMonths} tháng`,
    text: "Bảo hành bản in sau khi giao.",
    href: LANDING_LINKS.terms,
    linkLabel: "Điều khoản",
  },
  {
    figure: "3 mốc",
    text: "Tiền trả khi ký, trước giao, sau giao. Đợt sau giao cần hạn mức công nợ được duyệt. Chỉ nhận chuyển khoản.",
    href: LANDING_LINKS.payment,
    linkLabel: "Thanh toán",
  },
  {
    figure: `${LANDING_FACTS.defectReportDays} ngày`,
    text: `Hàng lỗi sản xuất: báo kể từ ngày giao, kèm từ 1 đến ${LANDING_FACTS.defectPhotosMax} ảnh. Hàng in theo thiết kế riêng không đổi trả vì đổi ý.`,
    href: LANDING_LINKS.returns,
    linkLabel: "Đổi trả",
  },
  {
    figure: "0 đồng",
    text: "Phí huỷ đơn trước khi in hàng loạt. Tiền đã trả được hoàn đủ.",
    href: LANDING_LINKS.cancellation,
    linkLabel: "Huỷ đơn",
  },
];
