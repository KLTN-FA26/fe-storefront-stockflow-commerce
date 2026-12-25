import { FACTS } from "@/content/facts";

import type { LandingAssetId } from "../data/landing-assets";

/** What is said at one place of the journey: a headline and one fact, set where that place's picture has room. */
export interface Words {
  /** Where they stand (journey.module.css, `.words[data-copy=…]`), and what the film fades them by. */
  at: "design" | "quote" | "signed" | "print" | "warehouse" | "truck";
  /** The headline, broken into the phrases it is read in. */
  lines: readonly string[];
  /** The figure it turns on, if it has one, and the rest of the sentence. */
  figure?: string;
  fact: string;
}

export interface Stage {
  id: "design" | "papers" | "print" | "warehouse" | "truck";
  /** The short name on the progress rail. */
  rail: string;
  words: readonly Words[];
  plate: LandingAssetId;
}

/** The five stages of an order. No fact stands anywhere else on the page: the contract's others are the ledger's. */
export const STAGES: readonly Stage[] = [
  {
    id: "design",
    rail: "Thiết kế",
    plate: "P1",
    words: [
      {
        at: "design",
        lines: ["Đặt logo", "lên ly"],
        fact: "Độ phân giải, vùng in và số màu được kiểm tra tự động.",
      },
    ],
  },
  {
    id: "papers",
    rail: "Báo giá, hợp đồng",
    plate: "P8",
    words: [
      {
        at: "quote",
        lines: ["Báo giá", "theo thùng"],
        figure: `${FACTS.quoteValidityDays}\u00a0ngày`,
        fact: "hiệu lực mặc định của báo giá",
      },
      {
        at: "signed",
        lines: ["Ký hợp đồng", "bằng OTP"],
        figure: `${FACTS.signDays}\u00a0ngày`,
        fact: "là thời hạn ký mặc định",
      },
    ],
  },
  {
    id: "print",
    rail: "Mẫu in và sản xuất",
    plate: "S3",
    words: [
      {
        at: "print",
        lines: ["Duyệt mẫu in", "trước khi sản xuất"],
        figure: `${FACTS.freeSampleRounds}\u00a0lần`,
        fact: "in mẫu miễn phí cho mỗi mặt hàng",
      },
    ],
  },
  {
    id: "warehouse",
    rail: "Lưu kho",
    plate: "S6",
    words: [
      {
        at: "warehouse",
        lines: ["Mỗi thùng", "một mã", "riêng"],
        fact: "Kho tra mã là biết thùng nằm ở vị trí nào.",
      },
    ],
  },
  {
    id: "truck",
    rail: "Giao hàng",
    plate: "P5",
    words: [
      {
        at: "truck",
        lines: ["Giao hàng", "theo lịch trong hợp đồng"],
        fact: "Quý khách theo dõi từng chuyến xe trong tài khoản.",
      },
    ],
  },
];
