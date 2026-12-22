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
/**
 * How the camera gets from one picture to the next. The journey is one camera going through real places, so a
 * picture is never laid over another: the camera pulls its focus, travels (the two pictures side by side, a wall's
 * dark between them, `towards` +1 right or down), or flies through an opening of the picture it is in, where the
 * next is first seen small (`x`, `y` in percent of the picture, `from` its first size).
 */
export type Move =
  | { kind: "focus" }
  | { kind: "travel"; axis: "x" | "y"; towards: 1 | -1 }
  | { kind: "fly"; x: number; y: number; from: number };

/** The move that ends on each stage, from the picture before it (a bridge, when the stage has any). */
export const STAGE_MOVES: Record<Stage["id"], Move> = {
  // The cup is held; the counter goes soft and the desk comes sharp behind it.
  design: { kind: "focus" },
  // Tilt down, off the screen and the cup onto the sheet lying on the desk.
  papers: { kind: "travel", axis: "y", towards: 1 },
  // Down from the mezzanine to the proof on the light table.
  sample: { kind: "travel", axis: "y", towards: 1 },
  // Along the floor from the line to the warehouse.
  cartons: { kind: "travel", axis: "x", towards: 1 },
  // The crane comes down from over the yard to the truck, at eye level.
  truck: { kind: "travel", axis: "y", towards: 1 },
};

/**
 * Pictures the camera passes between two stages, with no words: the places on the way. `before` is the stage the
 * camera is going to; a stage's bridges are passed in the order written. To add one, drop its file under
 * `public/landing/` and add a row: the journey makes room for it (`BRIDGE` screens each). Only pictures the audit
 * of the real process passed are here (QUY-TRINH-THAT.md): the two below as the staging floor and the yard. Its
 * shots S1 to S10 (desk over the plant, flexo press, cup former, collecting table, rack aisle, racks from above,
 * roof, staging, loading) are to be added as rows when their files arrive, in that order.
 */
export type Bridge = { id: string; src: string; before: Stage["id"]; move: Move };
export const BRIDGES: readonly Bridge[] = [
  // Up from the carton, over the floor where sealed cartons wait for their truck; far off, the open door.
  {
    id: "staging",
    src: "/landing/extra/v5-goods-high-angle.webp",
    before: "truck",
    move: { kind: "travel", axis: "y", towards: -1 },
  },
  // Out through that door: the yard from high up, a truck at the door.
  {
    id: "yard",
    src: "/landing/extra/v6-dock-crane.webp",
    before: "truck",
    move: { kind: "fly", x: 79, y: 23, from: 0.14 },
  },
];
/** Scroll a bridge adds, in screens: the move that reaches it and a moment on it. */
export const BRIDGE = 0.62;

/** Screens of scroll from one stage's start to the next's, before bridges: the opening, then the five stages. */
const LENGTHS = [1, 1.45, 2.15, 1.15, 1.3, 1.3] as const;
const bridgesBefore = (index: number) =>
  index >= 1 && index <= STAGES.length
    ? BRIDGES.filter((bridge) => bridge.before === STAGES[index - 1]!.id)
    : [];
const starts = () => {
  const out = [0];
  LENGTHS.forEach((length, index) => {
    const next = out[index]! + length + bridgesBefore(index + 1).length * BRIDGE;
    out.push(Math.round(next * 100) / 100);
  });
  return out as unknown as readonly [number, number, number, number, number, number, number];
};
/** Where the opening and each stage start, and where the last ends, in screens of scroll. */
export const STARTS = starts();
/** When the camera has settled on each bridge. */
export const BRIDGE_RESTS: readonly number[] = STAGES.flatMap((_, offset) => {
  const waiting = bridgesBefore(offset + 1);
  return waiting.map((_bridge, row) => STARTS[offset + 1]! - (waiting.length - row) * BRIDGE);
});
/** After the last stage: the truck is gone, the dock sinks into the dark the next section opens on. */
export const JOURNEY_EXIT = 0.6;
export const JOURNEY_SPAN = STARTS[STARTS.length - 1]! + JOURNEY_EXIT;
/** How long a stage takes to come in over the one before it, in the same units. */
export const PASS = 0.56;

/**
 * The moments at which a screen is composed and everything on it has settled: where a scroll that stops nearby is
 * eased to, so a mouse wheel lands on a finished picture. Offsets from each stage's start.
 */
export const BEATS = {
  design: { words: 0.3, flat: 0.8 },
  papers: { lines: 0.34, total: 0.7, signed: 1.14, plan: 1.5 },
  sample: { proof: 0.4 },
  cartons: { scanned: 0.62 },
  truck: { lit: 0.56 },
} as const;

export const RESTS: readonly number[] = [
  0,
  ...STAGES.flatMap((stage, index) =>
    Object.values(BEATS[stage.id]).map((offset) => STARTS[index + 1]! + offset),
  ),
  ...BRIDGE_RESTS,
  JOURNEY_SPAN,
].sort((a, b) => a - b);

/**
 * Where a scroll that has stopped is eased to, given where it stopped and which way it was going (+1 down, -1 up);
 * the same place when it should be left alone. A stage half way in is brought in, or let go again, so a wheel never
 * rests on two pictures at once. Near a composed moment the scroll goes on to it, or settles back on one it has
 * only just passed; anywhere else it stays where the hand left it.
 */
export function restFor(at: number, going: number): number {
  for (let index = 1; index <= STAGES.length; index += 1) {
    const from = STARTS[index]! - PASS;
    const settled = STARTS[index]! + Object.values(BEATS[STAGES[index - 1]!.id])[0]!;
    if (at > from && at < settled) {
      // Going down, a pass two fifths done is finished; going back up, it is undone from the same distance.
      if (at >= from + PASS * (going < 0 ? 0.6 : 0.4)) return settled;
      const before = RESTS.filter((rest) => rest <= from).at(-1)!;
      return from - before <= 0.3 ? before : at;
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
  { x: 0.455, y: 0.54, size: 0.44 },
] as const;
