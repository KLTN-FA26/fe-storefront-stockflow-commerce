import { FACTS } from "../facts";

export const CONTACT = {
  title: "Liên hệ",
  description:
    "Khách hàng đã có tài khoản liên hệ nhân viên kinh doanh phụ trách qua chat; doanh nghiệp chưa có tài khoản gửi yêu cầu mở tài khoản. Thời gian làm việc: thứ Hai đến thứ Bảy, 08:00–17:30.",
  /** The one way to a person, said as a message. */
  chat: {
    title: "Liên hệ nhân viên kinh doanh phụ trách",
    hours: `${FACTS.chatDays}, ${FACTS.chatHours} (giờ Việt Nam)`,
    goal: `Mục tiêu của chúng tôi: phản hồi tin nhắn đầu tiên trong ${FACTS.chatFirstReplyMinutes} phút làm việc và giải quyết yêu cầu trong ${FACTS.chatResolveWorkingDays} ngày làm việc.`,
  },
  noAccount: {
    title: "Doanh nghiệp chưa có tài khoản",
    text: "Quý khách gửi yêu cầu; nhân viên kinh doanh liên hệ và mở tài khoản. Báo giá được lập cho doanh nghiệp đã có tài khoản.",
  },
  channels: { id: "kenh-khac", title: "Điện thoại và email" },
  company: { id: "phap-nhan", title: "Thông tin doanh nghiệp" },
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt hàng" },
    { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
  ],
  picture: {
    src: "/landing/real/s1-office-window.webp",
    alt: "Ly giấy trên bàn văn phòng, sau cửa kính là xưởng in",
  },
} as const;
