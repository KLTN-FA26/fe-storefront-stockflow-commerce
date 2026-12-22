import { LANDING_FACTS } from "../data/landing-facts";

import type { LandingAssetId } from "../data/landing-assets";

const F = LANDING_FACTS;

export interface Stage {
  id: "design" | "papers" | "sample" | "cartons" | "truck";
  /** The short name on the progress rail. */
  rail: string;
  /** The headline, already broken into the lines that are revealed one by one. */
  lines: readonly string[];
  body: string;
  /** The figure that counts up, and what it counts. */
  figure: { value: number; unit: string; label: string };
  plate: LandingAssetId;
  foreground?: LandingAssetId;
  /**
   * Where the words stand and the side they come in from. `split` puts the headline at the top left and the figure
   * with its sentence at the bottom right, around a picture whose middle is the subject; `sky` keeps everything in
   * the band of sky above the dock, clear of the truck.
   */
  words: "left" | "right" | "low" | "top" | "split" | "sky";
}

/** The five stages. Every figure comes from `LANDING_FACTS`; every sentence is the approved script's, cut short. */
export const STAGES: readonly Stage[] = [
  {
    id: "design",
    rail: "Tệp thiết kế",
    lines: ["Bạn đặt logo lên mẫu,", "hệ thống kiểm tệp ngay"],
    body: "Hệ thống kiểm định dạng, vùng in và quét mã độc. Nhân viên Sale xem, rồi Điều phối sản xuất duyệt kỹ thuật.",
    figure: { value: F.imageMinDpi, unit: "DPI", label: "ảnh PNG, JPEG hoặc WebP từ mức này" },
    plate: "P1",
    foreground: "F1",
    words: "left",
  },
  {
    id: "papers",
    rail: "Báo giá, hợp đồng",
    lines: ["Báo giá theo số thùng,", "hợp đồng ký", "bằng mã OTP"],
    body: `Hợp đồng ghi các đợt giao và các đợt thanh toán, bạn có ${F.contractSigningDays} ngày để ký. Mã gửi về email, dùng trong ${F.otpMinutes} phút.`,
    figure: { value: F.quoteValidDays, unit: "ngày", label: "hiệu lực của một báo giá" },
    plate: "P8",
    words: "left",
  },
  {
    id: "sample",
    rail: "In tại xưởng",
    lines: ["In mẫu trước, bạn duyệt", "rồi mới in hàng loạt"],
    body: "Trước khi in hàng loạt, bạn huỷ đơn không mất phí và được hoàn đủ tiền đã trả.",
    figure: { value: F.freeSampleRounds, unit: "vòng", label: "mẫu miễn phí mỗi hợp đồng" },
    plate: "P7",
    words: "split",
  },
  {
    id: "cartons",
    rail: "Đóng thùng, nhập kho",
    lines: ["Hàng về kho trong thùng,", "mỗi thùng một mã"],
    body: "Kho nhận từng thùng theo mã và giữ đúng số thùng của hợp đồng cho đơn của bạn.",
    figure: {
      value: F.quantityTolerancePercent,
      unit: "%",
      label: "số lượng giao được lệch tối đa",
    },
    plate: "P9",
    words: "top",
  },
  {
    id: "truck",
    rail: "Xe nguyên chuyến",
    lines: ["Mỗi đợt giao", "là một chuyến xe riêng"],
    body: "Trả xong đợt thanh toán trước giao thì xe nhận hàng. Biển số và mã vận đơn hiện trong tài khoản, giao xong có hoá đơn VAT điện tử.",
    figure: { value: 1, unit: "chuyến xe", label: "cho mỗi đợt giao, đến địa chỉ trong hợp đồng" },
    plate: "P5",
    words: "sky",
  },
];

/**
 * Where the cup stands on the opening screen and at the design stage: its middle across the composition's column and
 * down the stage, and its size in the cup's own unit (journey.module.css: `--col`, `--cup-u`). After the design stage
 * it leaves: the cups of the later stages are in their photographs.
 */
export const CUP_MARKS = [
  { x: 0.73, y: 0.53, size: 0.74 },
  { x: 0.462, y: 0.56, size: 0.5 },
] as const;
