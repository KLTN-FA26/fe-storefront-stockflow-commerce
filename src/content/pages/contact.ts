import { FACTS } from "../facts";

export const CONTACT = {
  title: "Liên hệ",
  description:
    "Chat với Sale phụ trách nếu bạn đã có tài khoản; gửi yêu cầu mở tài khoản doanh nghiệp nếu chưa có. Giờ làm việc thứ Hai đến thứ Bảy, 08:00–17:30.",
  /** The one way to a person, said as a message. */
  chat: {
    title: "Nhắn cho Sale phụ trách doanh nghiệp bạn.",
    hours: `${FACTS.chatDays}, ${FACTS.chatHours} giờ Việt Nam`,
    goal: `Mục tiêu của chúng tôi: trả lời tin đầu trong ${FACTS.chatFirstReplyMinutes} phút làm việc, giải quyết trong ${FACTS.chatResolveWorkingDays} ngày làm việc.`,
  },
  noAccount: {
    title: "Bạn chưa có tài khoản",
    text: "Gửi yêu cầu, Sale liên hệ lại và mở tài khoản cho bạn. Báo giá chỉ lập cho doanh nghiệp đã có tài khoản.",
  },
  channels: { id: "kenh-khac", title: "Điện thoại và email" },
  company: { id: "phap-nhan", title: "Thông tin doanh nghiệp" },
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt in" },
    { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
  ],
  picture: {
    src: "/landing/real/s1-office-window.webp",
    alt: "Ly giấy trên bàn văn phòng, sau cửa kính là xưởng in",
  },
} as const;
