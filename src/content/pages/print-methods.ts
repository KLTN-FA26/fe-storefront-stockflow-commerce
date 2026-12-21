import type { ReadingPageContent } from "../types";

export const PRINT_METHODS: ReadingPageContent = {
  title: "Cách in",
  description:
    "So sánh các cách in: số màu tối đa, mực trắng, nét và chữ nhỏ nhất, số lượng nên đặt, thời gian in, loại hàng in được.",
  updated: "2026-12-22",
  summary: [
    "Mỗi cách in có số màu tối đa, nét mảnh nhất và loại hàng in được khác nhau.",
    "Bạn chọn cách in và bố cục khi thiết kế. Các con số dưới đây lấy từ cấu hình in hiện hành của hệ thống.",
  ],
  sections: [
    { id: "so-sanh", title: "So sánh các cách in", slot: "methods" },
    { id: "so-luong", title: "Số lượng và thời gian in", slot: "minimums" },
    { id: "loai-hang", title: "Loại hàng nào in được cách nào", slot: "options" },
    {
      id: "ai-chon",
      title: "Ai chọn cách in",
      blocks: [
        {
          kind: "p",
          text: "Bạn chọn cách in và bố cục (một mặt, hai mặt, quấn quanh thân) trên từng thiết kế. Khi trả thiết kế về, nhân viên có thể gợi ý cách in khác; thiết kế vẫn giữ cách in bạn đã chọn.",
        },
        {
          kind: "p",
          text: "Công cụ thiết kế đếm số màu của thiết kế và báo khi vượt số màu của cách in đã chọn, hoặc khi thiết kế cần mực trắng mà cách in không có. Yêu cầu tệp và các bước kiểm: xem [Gửi thiết kế](/huong-dan-thiet-ke).",
        },
      ],
    },
  ],
  related: [
    { href: "/huong-dan-thiet-ke", label: "Gửi thiết kế" },
    { href: "/chat-lieu", label: "Chất liệu" },
  ],
};
