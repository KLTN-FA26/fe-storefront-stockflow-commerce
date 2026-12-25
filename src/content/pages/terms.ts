import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

/** A value written into the text of a contract: it leads to the rule it belongs to, which `rule` names. */
export interface Blank {
  value: string;
  href: string;
  rule: string;
}

export interface Clause {
  id: string;
  title: string;
  text: readonly Rich[];
}

interface Party {
  id: string;
  title: string;
  /** What it owes the other, in the words of the contract. */
  duty: string;
  signs: { when: string; text: readonly Rich[] };
}

interface Terms extends PageText {
  /** The day the text was last changed. */
  updated: string;
  defaults: { id: string; title: string; text: readonly (string | Blank)[]; foot: string };
  parties: {
    id: string;
    seller: Party;
    buyer: Party & {
      who: string;
      /** Until somebody has tried a name on the home page. */
      anybody: string;
      sample: string;
      /** What is left open on the sample, as on a form. */
      open: readonly string[];
    };
  };
  limits: {
    id: string;
    title: string;
    /** In the order an order meets them. The figure begins the sentence: "7" "ngày để ký hợp đồng…". */
    items: readonly { days: number; text: string }[];
  };
  clauses: readonly Clause[];
}

export const TERMS: Terms = {
  title: "Điều khoản giao dịch",
  seoTitle: "Điều khoản giao dịch khi đặt in ly và túi",
  description:
    "Mức mặc định trong hợp đồng, nghĩa vụ và cách ký của hai bên, các thời hạn, phạt vi phạm, bồi thường, bất khả kháng và giải quyết tranh chấp.",
  updated: "2026-12-25",
  defaults: {
    id: "dieu-khoan-in-san",
    title: "Mức mặc định",
    text: [
      "Số lượng giao được chênh lệch ",
      {
        value: `±${FACTS.tolerancePercent}%`,
        href: "/tra-hang-khieu-nai#giao-thieu",
        rule: "Giao thiếu thùng",
      },
      ". Bản in được bảo hành ",
      {
        value: `${FACTS.warrantyMonths} tháng`,
        href: "/tra-hang-khieu-nai#bao-hanh",
        rule: "Bảo hành chất lượng in",
      },
      " kể từ ngày giao hàng. Mỗi mặt hàng có ",
      { value: `${FACTS.freeSampleRounds} lần`, href: "/mau-in-thu", rule: "Duyệt mẫu in" },
      " in mẫu miễn phí. Bên vi\u00a0phạm chịu phạt ",
      {
        value: `${FACTS.penaltyPercent}%`,
        href: "#phat-vi-pham",
        rule: "Phạt vi phạm và bồi thường",
      },
      " giá trị phần nghĩa vụ bị vi\u00a0phạm và bồi thường thiệt hại thực tế, trực tiếp.",
    ],
    foot: "Chênh lệch tính trên số lượng đặt của từng mặt hàng; khách hàng thanh toán theo số lượng thực giao. Các mức ở trang này là mức mặc định. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.",
  },
  parties: {
    id: "ky-dien-tu",
    seller: {
      id: "ben-ban",
      title: "Bên bán",
      duty: "Giao hàng đúng chủng loại, số lượng, chất lượng và thời hạn đã thỏa thuận.",
      signs: {
        when: "Ký sau",
        text: [
          "Hợp đồng có hiệu lực khi hai bên đã ký, và được lưu tại trang đơn hàng.",
          "Hợp đồng đã ký có mã QR để [xác minh](/quy-trinh-dat-hang#xac-minh).",
        ],
      },
    },
    buyer: {
      id: "ben-mua",
      title: "Bên mua",
      who: "Doanh nghiệp có mã số thuế; chúng tôi không bán lẻ.",
      anybody: "TÊN DOANH NGHIỆP",
      sample: "Mẫu",
      open: ["Mã số thuế", "Trụ sở", "Người đại diện"],
      duty: "Cung cấp thiết kế, duyệt mẫu in, nhận hàng và thanh toán đúng hạn.",
      signs: {
        when: "Ký trước",
        text: [
          `Bằng mã xác thực (OTP) nhận qua email. Mã dùng được trong ${FACTS.otpMinutes} phút và hết hiệu lực sau ${FACTS.otpTries} lần nhập sai.`,
          "Hoặc tải lên bản đã ký: tệp PDF ký số hoặc bản quét có chữ\u00a0ký\u00a0tay.",
          "Thông tin về việc ký được lưu làm bằng chứng. Xem trang [Bảo vệ dữ liệu cá nhân](/bao-mat#khi-ky).",
        ],
      },
    },
  },
  limits: {
    id: "moc-thoi-gian",
    title: "Thời hạn",
    items: [
      {
        days: FACTS.quoteValidityDays,
        text: "ngày để chấp nhận báo giá, kể từ ngày lập, trừ khi báo giá ghi thời hạn khác.",
      },
      { days: FACTS.signDays, text: "ngày để ký hợp đồng, kể từ ngày gửi hợp đồng." },
      {
        days: FACTS.signingInstallmentDays,
        text: "ngày cho khoản thanh toán khi ký hợp đồng, kể từ ngày ký.",
      },
      {
        days: FACTS.failedDeliveryReplyDays,
        text: "ngày để trả lời khi giao hàng không thành công, kể từ ngày nhận thông báo.",
      },
      {
        days: FACTS.returnWindowDays,
        text: "ngày để khiếu nại về số lượng, chất lượng, kể từ ngày giao của từng đợt.",
      },
      {
        days: FACTS.feeDueDays,
        text: "ngày để thanh toán khoản phí phát sinh, kể từ ngày ghi nhận khoản phí.",
      },
      {
        days: FACTS.disputeTalkDays,
        text: "ngày để thương lượng khi có tranh chấp, kể từ ngày một bên thông báo bằng văn bản.",
      },
    ],
  },
  clauses: [
    {
      id: "hinh-thanh",
      title: "Hình thành hợp đồng",
      text: [
        "Nhân viên kinh doanh lập hợp đồng riêng cho từng đơn hàng, sau khi khách hàng chấp nhận báo giá.",
        "Quá thời hạn ký, hợp đồng không tự hủy. Khách hàng ký được sau khi nhân viên kinh doanh gia hạn.",
      ],
    },
    {
      id: "phat-vi-pham",
      title: "Phạt vi phạm và bồi thường",
      text: [
        "Tiền phạt tính trên phần nghĩa vụ bị vi phạm, không tính trên giá trị cả hợp đồng.",
        "Ngoài tiền phạt, bên vi phạm bồi thường các thiệt hại thực tế, trực\u00a0tiếp do hành vi vi phạm gây ra.",
      ],
    },
    {
      id: "cham-tra",
      title: "Chậm thanh toán",
      text: [
        "Chúng tôi có quyền yêu cầu khách hàng trả tiền lãi trên số tiền chậm trả.",
        "Tiền lãi tính theo thời gian chậm trả và lãi suất nợ quá hạn trung bình trên thị trường tại thời điểm thanh toán.",
      ],
    },
    {
      id: "bat-kha-khang",
      title: "Bất khả kháng",
      text: [
        `Bên gặp sự kiện bất khả kháng thông báo bằng văn bản cho bên kia trong thời hạn ${FACTS.forceMajeureNoticeDays} ngày kể từ ngày sự kiện xảy ra. Bên đó áp dụng các biện pháp hợp lý để hạn chế thiệt hại.`,
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế của khách hàng",
      text: [
        "Khách hàng chịu trách nhiệm về nội dung, hình ảnh, nhãn hiệu và quyền sở hữu trí tuệ của thiết kế giao cho chúng tôi in.",
        "Quy định về mẫu in: xem trang [Duyệt mẫu in](/mau-in-thu).",
      ],
    },
    {
      id: "tranh-chap",
      title: "Giải quyết tranh chấp",
      text: [
        "Mọi tranh chấp phát sinh từ hợp đồng trước hết được hai bên giải quyết bằng thương lượng.",
        `Nếu thương lượng không thành sau ${FACTS.disputeTalkDays} ngày, mỗi bên có quyền yêu cầu Tòa án nhân dân có thẩm quyền giải quyết theo quy định của pháp luật Việt Nam.`,
      ],
    },
  ],
};
