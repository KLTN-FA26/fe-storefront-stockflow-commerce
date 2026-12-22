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
    rail: "Tệp thiết kế",
    lines: ["Bạn đặt logo lên mẫu,", "hệ thống kiểm tệp ngay"],
    body: "Hệ thống xem định dạng, vùng in và quét mã độc ngay khi bạn tải tệp lên.",
    figure: { value: F.imageMinDpi, unit: "DPI", label: "ảnh từ mức này là in được" },
    plate: "P1",
  },
  {
    id: "papers",
    rail: "Báo giá, hợp đồng",
    lines: ["Báo giá theo thùng,", "hợp đồng ký bằng mã OTP"],
    body: `Hợp đồng ghi rõ các đợt giao và các đợt thanh toán. Bạn có ${F.contractSigningDays}\u00a0ngày để ký.`,
    figure: { value: F.quoteValidDays, unit: "ngày", label: "hiệu lực của một báo giá" },
    plate: "P8",
  },
  {
    id: "print",
    rail: "In mẫu, in hàng loạt",
    lines: ["Bạn duyệt mẫu", "rồi mới in hàng loạt"],
    body: "Phôi ly mang đúng tên và màu trong bản bạn đã duyệt.",
    figure: { value: F.freeSampleRounds, unit: "vòng", label: "mẫu in miễn phí mỗi hợp đồng" },
    plate: "S3",
  },
  {
    id: "warehouse",
    rail: "Lưu kho",
    lines: ["Thùng nằm trên kệ", "tới ngày bạn nhận"],
    body: "Quét mã là biết thùng ở đâu. Kho giữ đủ số thùng của hợp đồng cho đơn của bạn.",
    figure: { value: 1, unit: "mã", label: "riêng cho từng thùng" },
    plate: "S6",
  },
  {
    id: "truck",
    rail: "Giao nguyên xe",
    lines: ["Giao nguyên xe,", "theo từng đợt"],
    body: "Bạn trả tiền theo các đợt trong hợp đồng, tài xế không thu tiền.",
    figure: { value: "Đã gồm", unit: "", label: "phí vận chuyển, trong đơn giá" },
    plate: "P5",
  },
];
