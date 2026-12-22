import { LANDING_FACTS } from "../data/landing-facts";

import type { LandingAssetId } from "../data/landing-assets";

const F = LANDING_FACTS;

export interface Stage {
  id: "design" | "papers" | "print" | "warehouse" | "truck";
  /** The short name on the progress rail. */
  rail: string;
  /** The headline, already broken into the lines that are revealed one by one. */
  lines: readonly string[];
  body: string;
  /** The one fact, and what it counts. */
  figure: { value: number | string; unit: string; label: string };
  plate: LandingAssetId;
}

/**
 * The five stages: one headline, one fact, one line each. No fact stands anywhere else on the page - the contract's
 * other figures are the ledger's (landing-facts.ts).
 */
export const STAGES: readonly Stage[] = [
  {
    id: "design",
    rail: "Thiết kế",
    lines: ["Đặt logo lên ly,", "kiểm tra tệp tự động"],
    body: "Hệ thống kiểm tra định dạng, độ phân giải và vùng in của tệp Quý khách tải lên.",
    figure: { value: F.imageMinDpi, unit: "DPI", label: "độ phân giải ảnh tối thiểu" },
    plate: "P1",
  },
  {
    id: "papers",
    rail: "Báo giá, hợp đồng",
    lines: ["Báo giá theo thùng,", "ký hợp đồng bằng OTP"],
    body: `Hợp đồng ghi rõ các đợt giao hàng và đợt thanh toán. Thời hạn ký mặc định là ${F.contractSigningDays}\u00a0ngày.`,
    figure: { value: F.quoteValidDays, unit: "ngày", label: "hiệu lực của báo giá" },
    plate: "P8",
  },
  {
    id: "print",
    rail: "Mẫu in và sản xuất",
    lines: ["Duyệt mẫu in", "trước khi sản xuất"],
    body: "Sản xuất hàng loạt được thực hiện theo mẫu in Quý khách đã duyệt.",
    figure: { value: F.freeSampleRounds, unit: "lần", label: "in mẫu miễn phí mỗi mặt hàng" },
    plate: "S3",
  },
  {
    id: "warehouse",
    rail: "Lưu kho",
    lines: ["Lưu kho", "đến ngày giao hàng"],
    body: "Vị trí từng thùng được tra cứu bằng mã. Số thùng đã đặt được giữ riêng cho Quý khách đến ngày giao hàng.",
    figure: { value: 1, unit: "mã", label: "riêng cho từng thùng" },
    plate: "S6",
  },
  {
    id: "truck",
    rail: "Giao hàng",
    lines: ["Giao hàng nguyên chuyến,", "theo lịch hợp đồng"],
    body: "Thanh toán bằng chuyển khoản theo hợp đồng, không thu tiền khi giao hàng.",
    figure: { value: "Đã gồm", unit: "", label: "phí vận chuyển trong đơn giá" },
    plate: "P5",
  },
];
