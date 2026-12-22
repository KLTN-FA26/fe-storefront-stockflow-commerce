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
  /** A second picture the stage moves on to, over the first. */
  plateThen?: LandingAssetId;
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
    body: "Bạn duyệt ảnh mẫu trong tài khoản. Trước khi in hàng loạt, bạn huỷ đơn không mất phí và được hoàn đủ tiền đã trả.",
    figure: { value: F.freeSampleRounds, unit: "vòng", label: "mẫu in miễn phí mỗi hợp đồng" },
    plate: "P7",
    plateThen: "P6",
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
    foreground: "F5",
    words: "sky",
  },
];

/**
 * When each screen is told, in the timeline's own units (one unit is one screen's worth of scrolling): the opening
 * screen, the five stages, and the moment the last one is over. The papers and the print stage have several beats and
 * get more room than the others.
 */
export const STARTS = [0, 1.2, 3.35, 5.9, 7.6, 8.9, 10.2] as const;
/** After the last stage: the truck is gone, the dock sinks into the dark the next section opens on. */
export const JOURNEY_EXIT = 0.4;
export const JOURNEY_SPAN = STARTS[STARTS.length - 1]! + JOURNEY_EXIT;
/**
 * How long each cut takes to the stage it leads to, in the same units; the opening screen has none. The first
 * three are one way of the camera, with the cup and then the sheet that came off it kept in frame, and get the room
 * to be watched.
 */
export const PASSES = [0, 0.9, 1, 1, 0.56, 0.56] as const;

/**
 * The moments at which a screen is composed and everything on it has settled: where a scroll that stops nearby is
 * eased to, so a mouse wheel lands on a finished picture. Offsets from each stage's start.
 */
export const BEATS = {
  design: { words: 0.4, flat: 1.12 },
  papers: { lines: 0.34, total: 0.7, signed: 1.14, plan: 1.5 },
  sample: { proof: 0.4, plant: 1.1 },
  cartons: { scanned: 0.62 },
  truck: { lit: 0.56 },
} as const;

export const RESTS: readonly number[] = [
  0,
  ...STAGES.flatMap((stage, index) =>
    Object.values(BEATS[stage.id]).map((offset) => STARTS[index + 1]! + offset),
  ),
  JOURNEY_SPAN,
];

/**
 * Where a scroll that has stopped is eased to, given where it stopped and which way it was going (+1 down, -1 up);
 * the same place when it should be left alone. A stage half way in is brought in, or let go again, so a wheel never
 * rests on two pictures at once. Near a composed moment the scroll goes on to it, or settles back on one it has
 * only just passed; anywhere else it stays where the hand left it.
 */
export function restFor(at: number, going: number): number {
  for (let index = 1; index <= STAGES.length; index += 1) {
    const pass = PASSES[index]!;
    const from = STARTS[index]! - pass;
    const settled = STARTS[index]! + Object.values(BEATS[STAGES[index - 1]!.id])[0]!;
    if (at > from && at < settled) {
      // Going down, a leg that has begun is played to its end - the first three at once, for they are one move each
      // and no frame inside them is a picture to stop on; going back up, it is undone from two fifths.
      const begun = index <= 3 ? 0.12 : 0.34;
      if (at >= from + pass * (going < 0 ? 0.6 : begun)) return settled;
      const before = RESTS.filter((rest) => rest <= from).at(-1)!;
      return from - before <= (going < 0 ? 0.4 : 0.15) ? before : at;
    }
  }
  let nearest = at;
  let gap = Infinity;
  for (const rest of RESTS) {
    const away = (rest - at) * going;
    const within = away >= 0 ? away <= 0.46 : -away <= 0.13;
    if (within && Math.abs(away) < gap) {
      gap = Math.abs(away);
      nearest = rest;
    }
  }
  return nearest;
}

/**
 * Where the cup stands on the opening screen and at the design stage: its middle across the composition's column and
 * down the stage, and its size in the cup's own unit (journey.module.css: `--col`, `--cup-u`). After the design stage
 * it leaves: the cups of the later stages are in their photographs.
 */
export const CUP_MARKS = [
  { x: 0.73, y: 0.53, size: 0.74 },
  { x: 0.462, y: 0.56, size: 0.5 },
] as const;
/** Its size at the design stage without WebGL, where the band is drawn beside it at the cup's own scale. */
export const CUP_SIZE_DRAWN = 0.42;
