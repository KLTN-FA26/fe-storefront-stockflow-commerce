import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

export type ReturnFault = "MISPRINT" | "DAMAGED" | "WRONG_ITEM";

interface ReturnsContent extends PageText {
  /** The day the text was last changed. */
  updated: string;
  /** Until when a fault is reported: seven leaves of a calendar, and the visitor's own last day on the last of them. */
  deadline: {
    id: string;
    lead: string;
    /** `first`: what comes before it, for a visitor and for a customer who is signed in already. */
    action: { href: string; label: string; first: { visitor: string; customer: string } };
    rules: readonly string[];
    label: string;
    /** Above the last day; `day` is the one the visitor gave. */
    today: string;
    on: (day: string) => string;
    until: (day: string) => string;
    field: {
      label: string;
      before: string;
      after: string;
      /** A day that cannot be read, or lies too far off. */
      unread: (example: string) => string;
    };
  };
  faults: {
    id: string;
    title: string;
    note: string;
    items: readonly { code: ReturnFault; name: string }[];
    /** Nothing to send back, so not a return: shown apart. */
    missing: { name: string; href: string; label: string };
  };
  /** Until when goods whose return was approved are back. */
  back: { id: string; lead: string; term: string; after: string };
  /** Who does what, in turn: the customer's part and the company's. */
  steps: {
    id: string;
    title: string;
    items: readonly { by: "customer" | "company"; who: string; does: string; note?: Rich }[];
  };
  /** The same delivery twice: short by what the tolerance lets go, and by more. */
  short: {
    id: string;
    title: string;
    lead: string;
    cartons: number;
    cases: readonly { missing: number; then: string; text: string }[];
    alt: (missing: number) => string;
    name: (missing: number) => string;
    foot: string;
  };
  warranty: {
    id: string;
    title: string;
    term: string;
    lead: string;
    /** The one condition, as the two marks a carton carries for it. */
    keep: { dry: string; shaded: string };
    text: readonly Rich[];
  };
  complaints: {
    id: string;
    title: string;
    lead: Rich;
    aims: readonly { value: string; label: string }[];
    /** Before the telephone number. */
    others: string;
  };
  failed: { id: string; title: string; text: Rich };
}

/** A delivery of twenty: enough to see one missing, and the tolerance of it is a whole carton. */
const CARTONS = 20;
const LET_GO = Math.floor((CARTONS * FACTS.tolerancePercent) / 100);

export const RETURNS: ReturnsContent = {
  title: "Trả hàng và khiếu nại",
  seoTitle: "Trả hàng, khiếu nại và bảo hành bản in",
  description: `Chúng tôi nhận trả hàng khi in sai, hư hỏng hoặc giao sai; khách hàng gửi yêu cầu kèm ảnh trong ${FACTS.returnWindowDays} ngày kể từ ngày giao. Giao thiếu thùng, bảo hành bản in.`,
  updated: "2026-12-25",
  deadline: {
    id: "thoi-han",
    lead: `Khách hàng gửi yêu cầu kèm từ 1 đến ${FACTS.returnPhotosMax} ảnh.`,
    action: {
      href: "/account/orders",
      label: "Gửi yêu cầu trả hàng",
      first: {
        visitor: "Đăng nhập, sau đó chọn đơn hàng đã giao.",
        customer: "Chọn đơn hàng đã giao.",
      },
    },
    rules: [
      "Thời hạn kết thúc lúc 24:00 của ngày cuối cùng, giờ Việt Nam. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.",
      "Quá thời hạn này, khách hàng được coi là đã chấp nhận hàng của đợt giao hàng đó; bảo hành chất lượng in vẫn áp dụng.",
    ],
    label: "ngày kể từ ngày giao",
    today: "Nếu nhận hàng hôm nay:",
    on: (day) => `Nếu nhận hàng ngày ${day}:`,
    until: (day) => `hết ${day}`,
    field: {
      label: "Ngày nhận hàng",
      before: "Ngày trước",
      after: "Ngày sau",
      unread: (example) => `Nhập ngày gần đây, theo dạng ${example}`,
    },
  },
  faults: {
    id: "loi-duoc-tra",
    title: "Trường hợp được trả hàng",
    note: "Chúng tôi không nhận trả hàng do khách hàng thay đổi ý định.",
    items: [
      { code: "MISPRINT", name: "In sai" },
      { code: "DAMAGED", name: "Hư hỏng" },
      { code: "WRONG_ITEM", name: "Giao sai" },
    ],
    missing: { name: "Giao thiếu", href: "#giao-thieu", label: "Giao bù hoặc giảm trừ" },
  },
  back: {
    id: "hang-ve-kho",
    lead: "Sau khi yêu cầu được duyệt, hàng phải về đến kho của chúng tôi trong",
    term: `${FACTS.returnShipDays} ngày`,
    after: "Quá thời hạn này, yêu cầu hết hiệu lực.",
  },
  steps: {
    id: "cac-buoc",
    title: "Các bước trả hàng",
    items: [
      {
        by: "customer",
        who: "Khách hàng",
        does: "gửi yêu cầu kèm ảnh.",
        note: "Tại [đơn hàng](/account/orders) trong tài khoản. Số lượng trả tính theo nguyên thùng.",
      },
      {
        by: "company",
        who: "Nhân viên kinh doanh",
        does: "xem ảnh, duyệt hoặc từ chối.",
      },
      {
        by: "customer",
        who: "Khách hàng",
        does: "gửi hàng về kho.",
      },
      {
        by: "company",
        who: "Nhân viên kinh doanh",
        does: "đề xuất số tiền hoàn.",
      },
      {
        by: "company",
        who: "Bộ phận kế toán",
        does: "hoàn tiền.",
        note: "Bằng chuyển khoản, hoặc cấn trừ vào đơn hàng khác nếu khách hàng chọn. Xem [Hoàn tiền](/thanh-toan#hoan-tien).",
      },
    ],
  },
  short: {
    id: "giao-thieu",
    title: "Giao thiếu thùng",
    lead: `Dung sai mặc định là ${FACTS.tolerancePercent}% số thùng của lần giao hàng, làm tròn xuống.`,
    cartons: CARTONS,
    cases: [
      {
        missing: LET_GO,
        then: "Giảm trừ khỏi hợp đồng",
        text: "Số thùng thiếu được trừ khỏi hợp đồng; khách hàng chỉ thanh toán số thùng thực nhận.",
      },
      {
        missing: LET_GO + 2,
        then: "Giao bù hoặc giảm trừ",
        text: `Khách hàng chọn một trong hai và báo nhân viên kinh doanh trong ${FACTS.shortfallChoiceDays} ngày kể từ ngày giao; hàng giao bù đi cùng đợt sau hoặc chuyến riêng. Quá thời hạn này, số thùng thiếu được giảm trừ.`,
      },
    ],
    alt: (missing) => `${CARTONS} thùng hàng xếp chồng, ${missing} chỗ ở hàng trên cùng để trống`,
    name: (missing) =>
      `Thiếu ${missing} trong ${CARTONS} thùng, ${missing > LET_GO ? "vượt" : "trong"} dung sai`,
    foot: "Phần giảm trừ tính theo đơn giá cộng thuế GTGT, trừ vào các đợt thanh toán. Phần đã thanh toán thừa được hoàn lại hoặc cấn trừ vào đơn hàng khác. Phương án đã thực hiện không thay đổi được.",
  },
  warranty: {
    id: "bao-hanh",
    title: "Bảo hành chất lượng in",
    term: `${FACTS.warrantyMonths} tháng`,
    lead: "Bản in không bong tróc, không lem mực khi sử dụng thông thường.",
    keep: { dry: "Bảo quản nơi khô ráo", shaded: "Tránh ánh nắng trực tiếp" },
    text: [
      "Thời hạn mặc định, tính từ ngày giao hàng. Không áp dụng cho hư hỏng do bảo quản hoặc sử dụng không đúng cách.",
      "Khách hàng gửi yêu cầu bảo hành cho nhân viên kinh doanh qua [chat](/chat).",
    ],
  },
  complaints: {
    id: "khieu-nai",
    title: "Khiếu nại",
    lead: `Khách hàng gửi khiếu nại cho nhân viên kinh doanh qua [chat](/chat) trong tài khoản, ${FACTS.chatDays}, ${FACTS.chatHours}.`,
    aims: [
      {
        value: `${FACTS.chatFirstReplyMinutes} phút`,
        label: "thời gian dự kiến trả lời tin nhắn đầu tiên, trong giờ làm việc",
      },
      {
        value: `${FACTS.chatResolveWorkingDays} ngày làm việc`,
        label: "thời gian dự kiến giải quyết yêu cầu",
      },
    ],
    others: "Khách hàng chưa có tài khoản xin gọi",
  },
  failed: {
    id: "giao-khong-thanh",
    title: "Giao hàng không thành công",
    text: "Khách hàng không cần gửi yêu cầu trả hàng. Xem [Giao hàng](/giao-hang#giao-khong-thanh).",
  },
};
