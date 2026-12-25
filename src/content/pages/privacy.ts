import type { PageText, Rich } from "../types";

/** What the letter says of the name and the ink tried on this site, around the two themselves. */
interface Said {
  /** Before the strip the name stands on. */
  says: string;
  /** After it, before the ink; missing while no ink is kept. */
  ink?: string;
  then: string;
}

/** Something kept, and what for: the two are read as one sentence. */
interface Kept {
  what: string;
  use: string;
}

interface Note {
  id: string;
  title: string;
  text: readonly Rich[];
}

/** A part of the page that opens as the letter does, on a sentence: its title and what follows it. */
interface Opened {
  id: string;
  title: string;
  says: string;
}

interface Privacy extends PageText {
  /** The day the text was last changed. */
  updated: string;
  letter: {
    /** Nothing tried, only an ink picked, a name typed; and once the visitor has had it erased. */
    none: Said;
    ink: Said;
    name: Said;
    gone: Said;
    actions: { ink: string; name: string; gone: string };
    /** Said to who does not see the bars, once they are over the words. */
    spoken: { ink: string; name: string };
    field: { label: string; empty: string };
    /** What the browser and the account keep besides. */
    more: readonly string[];
  };
  account: Opened & { items: readonly Kept[] };
  notes: readonly Note[];
  services: Opened & { items: readonly { name: string; gets: string }[] };
  verification: Opened & {
    /** The same two, set very large, each under a black bar. */
    hidden: readonly string[];
    text: readonly string[];
  };
}

export const PRIVACY: Privacy = {
  title: "Bảo vệ dữ liệu cá nhân",
  description:
    "Thông tin chúng tôi thu thập của doanh nghiệp và người liên hệ, thời điểm thu thập, mục đích sử dụng và các nhà cung cấp dịch vụ nhận dữ liệu.",
  updated: "2026-12-25",
  letter: {
    none: {
      says: "Trình duyệt này chưa giữ tên nhập thử nào.",
      then: "Khi Quý khách nhập một cái tên để xem thử bản in, tên và màu mực chỉ nằm trong thẻ đang\u00a0mở, không\u00a0gửi\u00a0đi\u00a0đâu.",
    },
    ink: {
      says: "Trình duyệt này chưa giữ tên nhập thử nào,",
      ink: "chỉ giữ màu mực",
      then: "Thông tin này nằm trong thẻ đang\u00a0mở, không\u00a0gửi\u00a0đi\u00a0đâu.",
    },
    name: {
      says: "Trình duyệt này đang giữ một cái tên:",
      ink: "và màu mực",
      then: "Hai thông tin này nằm trong thẻ đang\u00a0mở, không\u00a0gửi\u00a0đi\u00a0đâu.",
    },
    gone: {
      says: "Đã xóa. Trình duyệt này không còn giữ cái tên",
      ink: "và màu mực",
      then: "Tải lại trang hay mở trang khác, hai thông tin này cũng không trở lại.",
    },
    actions: { ink: "Xóa màu mực này", name: "Xóa tên này", gone: "Nhập tên khác" },
    spoken: { ink: "Đã xóa màu mực.", name: "Đã xóa tên và màu mực." },
    field: { label: "Tên nhập thử", empty: "Nhập thử một cái tên" },
    more: [
      "Trình duyệt còn nhớ sản phẩm, bố cục in, số lượng đã chọn và giao diện sáng hoặc tối. Khi đăng nhập, có thêm phiên đăng nhập và bản nháp chưa lưu.",
      "Tài khoản lưu nhiều hơn: thông tin doanh nghiệp, người liên hệ, người nhận hàng, tin nhắn, tệp thiết kế, ảnh và nhật ký thao tác.",
    ],
  },
  account: {
    id: "trong-tai-khoan",
    title: "Trong tài khoản",
    says: "có những thông tin Quý khách cung cấp:",
    items: [
      {
        what: "Tên công ty, mã số thuế, địa chỉ đăng ký, người đại diện và chức vụ",
        use: "để lập báo giá, hợp đồng và hóa đơn.",
      },
      { what: "Email và số điện thoại người liên hệ", use: "để đăng nhập và liên lạc." },
      {
        what: "Địa chỉ giao hàng, địa chỉ xuất hóa đơn, tên và số điện thoại người nhận",
        use: "để giao hàng và lập hóa đơn.",
      },
      { what: "Email nhận hóa đơn", use: "để gửi hóa đơn điện tử." },
      {
        what: "Tệp thiết kế, ảnh và tệp gốc",
        use: "để duyệt thiết kế, in mẫu và sản xuất hàng loạt.",
      },
      {
        what: "Tin nhắn và tệp gửi qua chat",
        use: "để trao đổi về thiết kế, báo giá và đơn hàng.",
      },
      { what: "Ảnh kèm yêu cầu trả hàng", use: "để xem xét yêu cầu đó." },
      {
        what: "Tài khoản ngân hàng của doanh nghiệp",
        use: "để hoàn tiền; không bắt buộc cung cấp.",
      },
    ],
  },
  notes: [
    {
      id: "form-mo-tai-khoan",
      title: "Khi yêu cầu mở tài khoản",
      text: [
        "Biểu mẫu thu thập tên doanh nghiệp, mã số thuế, họ tên, chức vụ, số điện thoại và email của người liên hệ. Biểu mẫu cũng hỏi tỉnh/thành phố, sản phẩm quan tâm, số lượng dự kiến mỗi tháng và ghi chú.",
        "Chúng tôi dùng các thông tin này để liên hệ tư vấn và mở tài khoản. Ô đồng ý xử lý dữ liệu cá nhân không được đánh dấu sẵn; biểu mẫu chỉ gửi được khi ô này đã được đánh dấu.",
      ],
    },
    {
      id: "khi-ky",
      title: "Khi ký hợp đồng",
      text: [
        "Hệ thống lưu họ tên, chức danh và sự đồng ý của người ký, cùng địa chỉ IP, trình duyệt và mã kiểm tra của tệp hợp đồng. Đây là bằng chứng cho chữ ký.",
      ],
    },
    {
      id: "nhat-ky",
      title: "Nhật ký thao tác",
      text: [
        "Hệ thống ghi lại các thao tác quan trọng, như ký hợp đồng và gửi yêu cầu: tài khoản nào thực hiện, vào lúc nào và từ địa chỉ IP nào.",
      ],
    },
  ],
  services: {
    id: "dich-vu-ngoai",
    title: "Năm dịch vụ bên ngoài",
    says: "nhận một phần dữ liệu:",
    items: [
      {
        name: "Thông báo giao dịch",
        gets: "Số tiền và nội dung chuyển khoản vào, ra tài khoản ngân hàng của chúng tôi",
      },
      {
        name: "Hóa đơn điện tử",
        gets: "Tên, mã số thuế, địa chỉ xuất hóa đơn, email nhận hóa đơn, hàng hóa và số tiền",
      },
      {
        name: "Gửi email",
        gets: "Email người nhận và nội dung: lời mời, mã xác thực (OTP), thông báo",
      },
      {
        name: "Lưu trữ tệp",
        gets: "Tệp thiết kế, ảnh, hợp đồng, hóa đơn và tệp gửi qua chat",
      },
      {
        name: "Bản đồ",
        gets: "Địa chỉ giao hàng, để gợi ý địa chỉ và tính khoảng cách đường bộ",
      },
    ],
  },
  verification: {
    id: "trang-xac-minh",
    title: "Trang xác minh hợp đồng",
    says: "không có số tiền và tên người ký:",
    hidden: ["Số tiền", "Tên người ký"],
    text: [
      "Ai quét mã QR ở cuối hợp đồng đã ký cũng mở được trang này mà không cần đăng nhập.",
      "Người xem đọc được số hợp đồng, tên hai công ty, trạng thái, thời điểm mỗi bên ký và mã kiểm tra của tệp.",
    ],
  },
};
