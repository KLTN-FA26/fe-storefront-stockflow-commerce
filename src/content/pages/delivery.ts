import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

interface Note {
  id: string;
  title: string;
  text: Rich;
}

interface DeliveryContent extends PageText {
  /** The day the text was last changed. */
  updated: string;
  /** Who pays for the trip: one line with the page's title, over the truck. */
  price: { label: string; value: string; note: readonly string[] };
  truck: { alt: string };
  /** What the receiver does before signing, each at its place on the record the truck leaves behind. */
  receive: {
    id: string;
    title: string;
    lead: string;
    acts: readonly { name: string; text: string }[];
  };
  /** The delivery record as the company prints it. Every name and number on it is a sample. */
  record: {
    title: string;
    sample: string;
    /** Written by hand: the day and the hour the goods change hands. */
    today: string;
    sender: string;
    receiver: string;
    /** Who receives as long as no name has been tried. */
    anybody: string;
    head: readonly [string, string, string];
    lines: readonly { goods: string; cartons: number }[];
    total: string;
    state: string;
    whole: (cartons: number) => string;
    differs: string;
    signatures: readonly string[];
    sign: string;
    blank: string;
  };
  /** What must be paid before a lot leaves the warehouse. */
  release: {
    id: string;
    title: string;
    lead: string;
    /** Each with what it is counted for. */
    payments: readonly { name: string; scope?: string }[];
    waiver: string;
    notes: readonly Note[];
  };
  /** The one stretch of an order in which its address may change. */
  address: {
    id: string;
    title: string;
    /** Before, during and after it; `how` is what is done instead. */
    stretches: readonly { when: string; answer: string; how?: string; open?: true }[];
    text: readonly string[];
  };
  /** A delivery that did not take place. */
  failed: {
    id: string;
    title: string;
    /** When the reason lies with the company. */
    ours: string;
    /** When it lies with the customer: until when they choose, and between what. */
    term: string;
    lead: string;
    ways: readonly { title: string; text: Rich }[];
    short: Note;
  };
}

export const DELIVERY: DeliveryContent = {
  title: "Giao hàng",
  seoTitle: "Phí giao hàng đã gồm trong đơn giá",
  description:
    "Đơn giá đã gồm phí vận chuyển. Cách kiểm hàng và ký biên bản khi nhận, điều kiện hàng rời kho, đổi địa điểm giao hàng và giao hàng không thành công.",
  updated: "2026-12-25",
  price: {
    label: "Phí vận chuyển đến nơi nhận",
    value: "đã gồm trong đơn giá",
    note: ["Theo lịch và số đợt ghi trong hợp đồng.", "Chưa gồm thuế\u00a0GTGT."],
  },
  truck: { alt: "Xe tải thùng kín của công ty, nhìn từ bên hông, trên thùng xe in tên StockFlow" },
  receive: {
    id: "nhan-hang",
    title: "Nhận hàng",
    lead: "Biên bản đi cùng xe, là căn cứ lập hóa đơn và thanh toán.",
    acts: [
      {
        name: "Đếm",
        text: "Khách hàng đếm số thùng và kiểm tra quy cách tại chỗ. Nhãn thùng ghi mã hàng, tên hàng, số lượng và mã thùng.",
      },
      {
        name: "Ghi",
        text: "Thiếu hoặc sai quy cách thì hai bên ghi ngay trên biên bản.",
      },
      {
        name: "Ký",
        text: "Khi hai bên ký, quyền sở hữu và rủi ro chuyển sang khách hàng.",
      },
    ],
  },
  record: {
    title: "Biên bản giao nhận hàng hóa",
    sample: "Mẫu, số liệu ví dụ",
    today: "Hôm nay, ngày …… tháng …… năm 20……, lúc …… giờ …… phút, tại nơi giao hàng",
    sender: "Bên giao",
    receiver: "Bên nhận",
    anybody: "Tên doanh nghiệp",
    head: ["Tên hàng", "Số thùng", "Thực nhận (thùng)"],
    lines: [
      { goods: "Ly giấy trắng", cartons: 12 },
      { goods: "Ly nhựa PET", cartons: 5 },
      { goods: "Túi kraft nâu", cartons: 3 },
    ],
    total: "Tổng cộng",
    state: "Tình trạng hàng hóa khi nhận",
    whole: (cartons) => `Đủ ${cartons} thùng, đúng quy cách, bao bì nguyên vẹn`,
    differs: "Có sai khác:",
    signatures: ["Đại diện bên giao", "Người vận chuyển", "Đại diện bên nhận"],
    sign: "(Ký, ghi rõ họ tên)",
    blank: "để trống",
  },
  release: {
    id: "dieu-kien",
    title: "Hàng rời kho khi các khoản trước giao hàng đã được trả đủ",
    lead: "Trước mỗi đợt giao hàng, chúng tôi kiểm tra các khoản sau, nếu hợp đồng có.",
    payments: [
      { name: "Khoản khi ký hợp đồng" },
      { name: "Khoản trước khi giao", scope: "tính cho cả đơn hàng" },
      { name: "Khoản trước khi giao", scope: "tính riêng cho đợt giao hàng này" },
    ],
    waiver:
      "Nhân viên kinh doanh có thể đồng ý giao trước khi khoản tính riêng cho đợt này được thanh toán. Hai khoản còn lại vẫn phải trả trước.",
    notes: [
      {
        id: "cach-giao",
        title: "Nơi giao",
        text: "Hợp đồng ghi địa điểm, người nhận và khoảng thời gian của từng đợt giao hàng.",
      },
      {
        id: "theo-doi",
        title: "Theo dõi xe",
        text: "Trang đơn hàng trong tài khoản ghi mã chuyến, biển số xe và kết quả giao hàng.",
      },
      {
        id: "luu-kho",
        title: "Lưu kho",
        text: "Miễn phí đến hết khoảng thời gian giao hàng đã thống nhất. Nhận muộn hơn, hai bên thỏa thuận phí bằng phụ lục hợp đồng.",
      },
    ],
  },
  address: {
    id: "doi-dia-chi",
    title: "Đổi địa điểm giao hàng",
    stretches: [
      {
        when: "Chưa ký hợp đồng",
        answer: "Sửa trong hợp đồng",
        how: "Khách hàng gửi yêu cầu chỉnh sửa ở trang hợp đồng; chúng tôi gửi bản mới để ký.",
      },
      { when: "Đã ký, xe đầu tiên chưa rời kho", answer: "Đổi được", open: true },
      { when: "Xe đầu tiên đã rời kho", answer: "Không đổi được" },
    ],
    text: [
      "Khách hàng báo nhân viên kinh doanh và xác nhận địa điểm mới bằng tin nhắn hoặc email. Thay đổi được ghi trong phụ lục hợp đồng.",
      `Nếu phát sinh chi phí, khách hàng thanh toán phụ phí theo phụ lục. Phụ phí đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày bộ phận kế toán ghi nhận và được đưa vào hóa đơn kế tiếp.`,
    ],
  },
  failed: {
    id: "giao-khong-thanh",
    title: "Giao hàng không thành công",
    ours: "Khi lý do từ phía chúng tôi, hàng được giao lại và khách hàng không chịu phí.",
    term: `${FACTS.failedDeliveryReplyDays} ngày`,
    lead: "là thời hạn mặc định để khách hàng chọn một phương án, kể từ ngày nhận thông báo, khi lý do từ phía khách hàng: vắng mặt, từ chối nhận hàng hoặc cung cấp sai địa chỉ.",
    ways: [
      {
        title: "Giao lại",
        text: `Sau khi hàng về kho, bằng chuyến riêng hoặc cùng đợt giao hàng sau. Khi hợp đồng có quy định, khách hàng chịu phí giao lại và chi phí đưa hàng về kho theo mức chúng tôi báo. Phí đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày được ghi nhận.`,
      },
      {
        title: "Giữ hàng",
        text: "Chúng tôi giữ hàng đến ngày khách hàng hẹn nhận. Phí lưu kho (nếu có) theo phụ lục hợp đồng.",
      },
      {
        title: "Chấm dứt phần chưa giao",
        text: "Khách hàng chịu phí theo hợp đồng, xem [Hủy đơn hàng](/huy-don#phi-huy). Quá thời hạn trên mà khách hàng không trả lời, chúng tôi có quyền thông báo chấm dứt.",
      },
    ],
    short: {
      id: "giao-thieu",
      title: "Giao thiếu thùng",
      text: "Phần thiếu được giảm trừ hoặc giao bù. Xem [Trả hàng và khiếu nại](/tra-hang-khieu-nai#giao-thieu).",
    },
  },
};
