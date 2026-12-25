import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

interface Words {
  title: string;
  text: string;
}

interface PrintSamplesContent extends PageText {
  /** The day the text was last changed. */
  updated: string;
  /** What the contract gives, under the title. */
  free: string;
  /** The way to a customer's own proofs. */
  own: string;
  /** The proof one answers in the opening. */
  trial: {
    picture: string;
    approve: string;
    reprint: string;
    restart: string;
    /** What is printed on a sheet. */
    sheet: {
      round: (round: number) => string;
      ink: (ink: string) => string;
      /** On a sheet that is not printed yet. */
      bare: string;
      asks: string;
      approved: string;
      reprint: string;
      note: string;
    };
    /** What the page says while a free proof waits, by its number. */
    rounds: readonly Words[];
    /** Asked for one more than is free. */
    over: Words;
    approved: Words;
  };
  steps: {
    id: string;
    title: string;
    /** Whose turn it is, and what is done: the customer's own turn stands out, with the two answers in their colours. */
    turns: readonly { who: string; does: string; own?: boolean }[];
    answers: Record<"approve" | "reprint", string>;
    notes: readonly Rich[];
  };
  count: {
    id: string;
    title: string;
    kinds: readonly { counts: string; when: string; text: string }[];
  };
}

const FREE = FACTS.freeSampleRounds;

export const PRINT_SAMPLES: PrintSamplesContent = {
  title: "Duyệt mẫu in",
  seoTitle: "Duyệt mẫu in trước khi sản xuất",
  description:
    "Trước khi sản xuất hàng loạt, bộ phận sản xuất in mẫu và gửi ảnh, video để Quý khách duyệt trong tài khoản. Số lần in mẫu miễn phí và cách duyệt.",
  updated: "2026-12-25",
  free: `${FREE} lần in mẫu miễn phí cho mỗi mặt hàng`,
  own: "Mẫu in của Quý khách",
  trial: {
    picture: "Hình minh họa",
    approve: "Thử duyệt",
    reprint: "Thử yêu cầu in lại",
    restart: "Thử lại từ đầu",
    sheet: {
      round: (round) => `Mẫu in lần ${round}`,
      ink: (ink) => `Màu ${ink.charAt(0).toLocaleLowerCase("vi")}${ink.slice(1)}`,
      bare: "Chưa in",
      asks: "Quý khách trả lời",
      approved: "Đã duyệt",
      reprint: "Yêu cầu in lại",
      note: "Ghi chú: đổi màu",
    },
    rounds: [
      { title: `Lần 1 trên ${FREE}`, text: "Mẫu in chờ Quý khách trả lời." },
      {
        title: `Lần 2 trên ${FREE}`,
        text: "Mẫu in lại đã đổi màu theo ghi chú của Quý khách.",
      },
    ],
    over: {
      title: "Hết lần miễn phí",
      text: "Nếu Quý khách còn thay đổi, hai bên thỏa thuận chi phí trước khi in.",
    },
    approved: {
      title: "In hàng loạt",
      text: "Chỉ bắt đầu khi Quý khách đã duyệt mẫu in của mọi mặt hàng. Duyệt rồi không đổi được.",
    },
  },
  steps: {
    id: "cac-buoc",
    title: "Các bước duyệt mẫu in",
    turns: [
      {
        who: "Bộ phận sản xuất",
        does: "in mẫu, tải ảnh và video của từng mặt hàng lên tài khoản.",
      },
      { who: "Quý khách", does: "duyệt, hoặc yêu cầu in lại.", own: true },
      {
        who: "Bộ phận sản xuất",
        does: "in lại mẫu được yêu cầu; Quý khách duyệt lại.",
      },
      {
        who: "Bộ phận sản xuất",
        does: "in hàng loạt khi mọi mặt hàng đã được duyệt.",
      },
    ],
    answers: { approve: "duyệt", reprint: "yêu cầu in lại" },
    notes: [
      "Quý khách trả lời từng mặt hàng hoặc một lần cho tất cả, tại mục [Duyệt mẫu in](/my-designs/print-samples) trong tài khoản. Khi đặt lại một thiết kế đã sản xuất, có thể không cần in mẫu.",
      `Mẫu in chờ trả lời quá ${FACTS.sampleReminderDays} ngày, chúng tôi nhắc Quý khách trong tài khoản và qua email, không quá một lần mỗi ngày cho mỗi lần in mẫu.`,
      "Mẫu in đã duyệt là căn cứ nghiệm thu. Sau khi bắt đầu in hàng loạt, việc hủy đơn hàng cần có sự đồng ý của chúng tôi và có thể phát sinh phí. Xem [Hủy đơn hàng](/huy-don).",
    ],
  },
  count: {
    id: "mien-phi",
    title: "Số lần in mẫu miễn phí",
    kinds: [
      {
        counts: "Không trừ",
        when: "In lại do chúng tôi in sai",
        text: "Số lần in mẫu miễn phí của Quý khách giữ nguyên.",
      },
      {
        counts: "Trừ một lần",
        when: "In lại do Quý khách đổi màu, vị trí hoặc chi tiết",
        text: `Mặc định mỗi mặt hàng có ${FREE} lần in mẫu miễn phí, tính cả lần in đầu. Hết số lần này, hai bên thỏa thuận chi phí trước khi in. Hợp đồng có quy định khác thì áp dụng theo hợp đồng.`,
      },
    ],
  },
};
