import { FACTS } from "../facts";

export const CONTACT = {
  title: "Liên hệ",
  seoTitle: "Liên hệ đặt in ly và túi kraft",
  description:
    "Số điện thoại, giờ làm việc và địa chỉ của chúng tôi. Khách hàng có tài khoản chat với nhân viên kinh doanh phụ trách.",
  updated: "2026-12-24",
  hours: {
    states: { always: "Giờ làm việc", in: "Trong giờ làm việc", out: "Ngoài giờ làm việc" },
    written: `${FACTS.chatDays.replace(/^t/, "T")}, ${FACTS.chatHours}, giờ Việt Nam`,
  },
  /** For whoever is no customer yet. */
  account: {
    title: "Doanh nghiệp chưa có tài khoản",
    text: "Quý khách gửi yêu cầu bất cứ lúc nào. Nhân viên kinh doanh liên hệ lại để mở tài khoản và lập báo giá.",
  },
  /** For a customer who is signed out. */
  signIn: {
    before: "Đã có tài khoản:",
    link: "đăng nhập",
    after: "để chat với nhân viên kinh doanh phụ trách.",
  },
  chat: {
    title: "Chat với nhân viên kinh doanh phụ trách",
    text: `Mục tiêu của chúng tôi: phản hồi tin nhắn đầu tiên trong ${FACTS.chatFirstReplyMinutes} phút làm việc, giải quyết yêu cầu trong ${FACTS.chatResolveWorkingDays} ngày làm việc.`,
    /** Said instead of the aims while nobody is there to keep them. */
    after: "Tin nhắn gửi ngoài giờ được trả lời trong giờ làm việc.",
  },
  /** The desk before the workshop's window, one frame with its lamp lit and out. */
  picture: {
    lit: "/landing/real/s1-office-window.webp",
    out: "/landing/plates/s1-office-window-off.webp",
    sizes: "min(164svh, 128rem)",
    alt: (name: string) =>
      `Ly giấy in tên ${name} trên bàn làm việc, sau cửa kính là cơ sở sản xuất của chúng tôi`,
  },
} as const;
