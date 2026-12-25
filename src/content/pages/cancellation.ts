import { FACTS } from "../facts";

import type { KeyFacts, PageText, Rich } from "../types";

interface CancellationContent extends PageText {
  /** The day the text was last changed. */
  updated: string;
  /** How far an order has come, and what stopping it then costs. */
  key: KeyFacts;
  /** The request a customer sends, and the sheet it is written on. */
  request: {
    id: string;
    title: string;
    text: readonly Rich[];
    /** The way there, for a customer and for somebody who is signed out. */
    orders: string;
    signIn: string;
    sheet: {
      title: string;
      sample: string;
      customer: string;
      /** Who asks, until the visitor has tried a name of their own. */
      anybody: string;
      /** The last one has to be explained, on a line of its own. */
      reasons: readonly string[];
      note: string;
    };
  };
  /** Where the money paid goes. Both cases are as long as each other: the lengths are an illustration. */
  fee: {
    id: string;
    title: string;
    text: readonly string[];
    paid: string;
    fee: string;
    more: { title: string; rest: string; how: Rich };
    less: { title: string; rest: string; how: Rich };
  };
  after: {
    id: string;
    title: string;
    /** Before and after the contract is signed. */
    ways: readonly { title: string; text: string }[];
    line: string;
  };
}

/** What the first stage of `key` costs, as a sum of money. */
export const CANCELLATION_OPENING = { fee: "0 đồng" } as const;

export const CANCELLATION: CancellationContent = {
  title: "Hủy đơn hàng",
  seoTitle: "Hủy đơn hàng và phí hủy",
  description:
    "Hủy trước khi sản xuất hàng loạt: không tính phí, hoàn lại toàn bộ số tiền đã thanh toán. Sau đó cần chúng tôi đồng ý và có thể phát sinh phí.",
  updated: "2026-12-24",
  key: {
    id: "tung-giai-doan",
    title: "Đơn hàng đang ở giai\u00a0đoạn\u00a0nào?",
    items: [
      {
        label: "Chưa sản xuất hàng\u00a0loạt",
        value: CANCELLATION_OPENING.fee,
        note: "Hoàn lại toàn\u00a0bộ số tiền đã thanh toán.",
      },
      {
        label: "Đã bắt đầu sản xuất hàng\u00a0loạt",
        value: "Khi chúng tôi\nđồng ý",
        note: "Hai bên thỏa thuận [phí hủy](#phi-huy); phần còn lại được hoàn.",
      },
      {
        label: "Xe đầu tiên của đơn hàng đã rời kho",
        value: "Không\nhủy được",
        note: "Hàng lỗi được xử lý theo [Trả\u00a0hàng và khiếu\u00a0nại](/tra-hang-khieu-nai).",
      },
    ],
    foot: "Sản xuất hàng loạt bắt đầu khi đơn sản xuất đầu tiên của đơn hàng được đưa vào in.",
  },
  request: {
    id: "gui-yeu-cau",
    title: "Gửi yêu cầu hủy",
    text: [
      "Khách hàng xem trạng thái đơn hàng và gửi yêu cầu kèm lý do tại [trang đơn hàng](/account/orders). Nhân viên kinh doanh trả lời tại cùng trang. Trong khi chờ trả lời, đơn hàng vẫn được thực hiện.",
      "Yêu cầu gửi được đến khi xe đầu tiên của đơn hàng rời kho. Khi một yêu cầu đang chờ trả lời, khách hàng chưa gửi được yêu cầu khác.",
    ],
    orders: "Đơn hàng của tôi",
    signIn: "Đăng nhập",
    sheet: {
      title: "Yêu cầu hủy đơn hàng",
      sample: "Mẫu",
      customer: "Khách hàng",
      anybody: "Tên doanh nghiệp",
      reasons: ["Không cần đơn hàng này nữa", "Đặt trùng đơn hàng", "Lý do khác"],
      note: "Cần ghi chú",
    },
  },
  fee: {
    id: "phi-huy",
    title: "Phí hủy được trừ vào số tiền khách hàng đã thanh toán",
    text: [
      "Hai bên thỏa thuận phí hủy theo tỷ lệ phần trăm số tiền chúng tôi đã nhận, hoặc theo một số tiền cụ thể, không vượt quá giá trị hợp đồng.",
      "Nếu hợp đồng quy định khác thì áp dụng theo hợp đồng.",
    ],
    paid: "Đã thanh toán",
    fee: "Phí hủy",
    more: {
      title: "Đã thanh toán nhiều hơn phí hủy",
      rest: "Hoàn lại",
      how: "[Chuyển khoản hoặc cấn trừ vào đơn hàng khác](/thanh-toan#hoan-tien)",
    },
    less: {
      title: "Đã thanh toán ít hơn phí hủy",
      rest: "Còn thiếu",
      how: `Đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày được ghi nhận`,
    },
  },
  after: {
    id: "sau-khi-huy",
    title: "Hợp đồng sau khi hủy",
    ways: [
      {
        title: "Hủy trước khi ký",
        text: "Hợp đồng được hủy cùng đơn hàng, không tính phí.",
      },
      {
        title: "Hủy sau khi ký",
        text: "Hợp đồng được thanh lý sau khi hai bên quyết toán xong.",
      },
    ],
    line: "Khách hàng ký",
  },
};
