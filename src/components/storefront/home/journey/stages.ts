import { LANDING_FACTS } from "../data/landing-facts";

import type { LandingAssetId } from "../data/landing-assets";

const F = LANDING_FACTS;

/** A note pinned to a thing in the picture: where the thing is and where the note sits, in shares of the stage. */
export interface Callout {
  text: string;
  /** The point named, then the note's own corner: [x, y] each. */
  at: readonly [number, number];
  note: readonly [number, number];
}

export interface Stage {
  id: "design" | "papers" | "sample" | "cartons" | "truck";
  /** The short name on the progress rail. */
  rail: string;
  /** The headline, already broken into the lines that are revealed one by one. */
  lines: readonly string[];
  body: string;
  /** The figure that counts up, and what it counts. */
  figure: { value: number; unit: string; label: string };
  callouts: readonly Callout[];
  plate: LandingAssetId;
  /** The picture standing in for the whole stage until its photographs are supplied. */
  standIn: LandingAssetId;
  foreground?: LandingAssetId;
  /** Where the words stand and the side they come in from. */
  words: "left" | "right" | "low" | "top";
}

/** The five stages. Every figure comes from `LANDING_FACTS`; every sentence is the approved script's, cut short. */
export const STAGES: readonly Stage[] = [
  {
    id: "design",
    rail: "Tệp thiết kế",
    lines: ["Bạn đặt logo lên mẫu,", "hệ thống kiểm tệp ngay"],
    body: "Hệ thống kiểm định dạng, vùng in và quét mã độc. Nhân viên Sale xem, rồi Điều phối sản xuất duyệt kỹ thuật.",
    figure: { value: F.imageMinDpi, unit: "DPI", label: "ảnh PNG, JPEG hoặc WebP từ mức này" },
    callouts: [
      { text: "Vùng in", at: [0.7, 0.5], note: [0.86, 0.3] },
      { text: "Khuôn in trải phẳng", at: [0.47, 0.6], note: [0.4, 0.8] },
    ],
    plate: "P1",
    standIn: "A5-1",
    foreground: "F1",
    words: "left",
  },
  {
    id: "papers",
    rail: "Báo giá, hợp đồng",
    lines: ["Báo giá theo số thùng,", "hợp đồng ký", "bằng mã OTP"],
    body: `Hợp đồng ghi các đợt giao và các đợt thanh toán, bạn có ${F.contractSigningDays} ngày để ký. Mã gửi về email, dùng trong ${F.otpMinutes} phút.`,
    figure: { value: F.quoteValidDays, unit: "ngày", label: "hiệu lực của một báo giá" },
    callouts: [
      { text: "Báo giá", at: [0.2, 0.42], note: [0.08, 0.2] },
      { text: "Hợp đồng đã ký, có mã QR để xác minh", at: [0.46, 0.5], note: [0.36, 0.86] },
    ],
    plate: "P2",
    standIn: "A5-2",
    words: "right",
  },
  {
    id: "sample",
    rail: "Mẫu in",
    lines: ["In mẫu trước,", "bạn duyệt rồi", "mới in hàng loạt"],
    body: "Bạn duyệt ảnh mẫu trong tài khoản. Trước khi in hàng loạt, bạn huỷ đơn không mất phí và được hoàn đủ tiền đã trả.",
    figure: { value: F.freeSampleRounds, unit: "vòng", label: "mẫu in miễn phí mỗi hợp đồng" },
    callouts: [{ text: "Mẫu vòng 1: đã duyệt", at: [0.62, 0.42], note: [0.44, 0.13] }],
    plate: "P3",
    standIn: "A5-3",
    foreground: "F3",
    words: "left",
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
    callouts: [{ text: "Mã thùng và tên quán", at: [0.62, 0.56], note: [0.42, 0.84] }],
    plate: "P4",
    standIn: "A5-4",
    foreground: "F4",
    words: "top",
  },
  {
    id: "truck",
    rail: "Xe nguyên chuyến",
    lines: ["Mỗi đợt giao", "là một chuyến xe riêng"],
    body: "Trả xong đợt thanh toán trước giao thì xe nhận hàng. Bạn thấy biển số và mã vận đơn trong tài khoản; sau mỗi lần giao có hoá đơn VAT điện tử.",
    figure: { value: 1, unit: "chuyến xe", label: "cho mỗi đợt giao, đến địa chỉ trong hợp đồng" },
    callouts: [{ text: "Biển số và mã vận đơn", at: [0.72, 0.66], note: [0.82, 0.84] }],
    plate: "P5",
    standIn: "A5-5",
    foreground: "F5",
    words: "top",
  },
];

/** Where the cup stands on each screen: its middle in shares of the stage, its height in shares of the stage's. */
export const CUP_MARKS = [
  { x: 0.72, y: 0.52, size: 0.78, opacity: 1, blur: 0 },
  { x: 0.7, y: 0.52, size: 0.56, opacity: 1, blur: 0 },
  { x: 0.5, y: 1.2, size: 0.4, opacity: 0, blur: 0 },
  { x: 0.74, y: 0.62, size: 1.2, opacity: 1, blur: 0 },
  { x: 0.64, y: 0.5, size: 0.12, opacity: 0, blur: 0 },
  { x: 0.64, y: 0.5, size: 0.12, opacity: 0, blur: 0 },
] as const;
