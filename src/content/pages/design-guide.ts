import type { ReadingPageContent } from "../types";

export const DESIGN_GUIDE: ReadingPageContent = {
  title: "Gửi thiết kế",
  description:
    "Tệp thiết kế nhận những định dạng nào, hệ thống kiểm gì trước khi gửi duyệt, ai duyệt và màu in so với màn hình.",
  updated: "2026-12-22",
  summary: [
    "Bạn thiết kế trong tài khoản, trên khuôn của từng mẫu, rồi gửi duyệt. Sale xem trước, điều phối sản xuất duyệt kỹ thuật.",
    "Ảnh cần đạt độ phân giải tối thiểu của khuôn (mặc định 300 DPI ở kích thước in thật) và mọi chi tiết phải nằm trong vùng in.",
  ],
  sections: [
    {
      id: "tep-nhan",
      title: "Tệp nhận",
      blocks: [
        {
          kind: "table",
          caption: "Định dạng và giới hạn tệp",
          head: ["Loại tệp", "Định dạng", "Giới hạn"],
          rows: [
            [
              "Ảnh đặt lên thiết kế",
              "PNG, JPEG, WebP (khuôn có thể giới hạn thêm)",
              "Tối đa 50 MB mỗi tệp",
            ],
            [
              "Tệp gốc kèm thiết kế",
              "AI, PDF, EPS, SVG, CDR",
              "Tối đa 50 MB mỗi tệp, 20 tệp mỗi thiết kế",
            ],
          ],
        },
        {
          kind: "p",
          text: "Khi tải lên, mỗi tệp được kiểm định dạng theo nội dung thật, kiểm dung lượng và quét mã độc. Tệp không đạt bị từ chối ngay.",
        },
      ],
    },
    {
      id: "kiem-truoc",
      title: "Kiểm trước khi gửi duyệt",
      blocks: [
        { kind: "p", text: "Những lỗi sau phải sửa thì thiết kế mới gửi duyệt được:" },
        {
          kind: "list",
          items: [
            "Ảnh thấp hơn độ phân giải tối thiểu của khuôn.",
            "Chi tiết nằm ngoài vùng in.",
            "Vượt số màu của cách in, hoặc dùng mực trắng khi cách in không có mực trắng.",
            "Có nền khi ly in theo khung một mặt hoặc hai mặt.",
          ],
        },
        {
          kind: "p",
          text: "Ảnh chuyển sắc hoặc phần trong suốt ở cách in chỉ in mảng màu đặc bị chặn hoặc được đánh dấu cần kiểm, tuỳ cách in. Chi tiết nằm trên đường nối của ly in quấn quanh thân bị chặn; chi tiết chỉ chồng qua mép đường nối thì được ghi chú.",
        },
        {
          kind: "p",
          text: "Chữ quá nhỏ, nét quá mảnh hay chi tiết sát mép vùng an toàn chỉ được nhắc, không chặn.",
        },
      ],
    },
    {
      id: "ai-duyet",
      title: "Ai duyệt",
      blocks: [
        {
          kind: "p",
          text: "Sale phụ trách xem thiết kế trước, rồi chuyển cho điều phối sản xuất duyệt kỹ thuật. Mỗi người đều có thể trả thiết kế về kèm lý do; bạn sửa rồi gửi lại.",
        },
      ],
    },
    {
      id: "mau-man-hinh",
      title: "Màu trên màn hình và màu in",
      blocks: [
        {
          kind: "p",
          text: "Hình xem trước phẳng và 3D để tham khảo; màu in thật có thể khác màn hình. Màu in theo [mẫu in thử](/mau-in-thu) bạn đã duyệt. Chênh lệch nhẹ về màu giữa các lần in, hoặc giữa bản in và màn hình, không bị coi là hàng không đúng hợp đồng.",
        },
      ],
    },
    {
      id: "noi-dung",
      title: "Nội dung thiết kế",
      blocks: [
        {
          kind: "p",
          text: "Bạn chịu trách nhiệm về nội dung, hình ảnh, nhãn hiệu và quyền sở hữu trí tuệ của thiết kế gửi in.",
        },
      ],
    },
  ],
  related: [
    { href: "/phuong-phap-in", label: "Cách in" },
    { href: "/mau-in-thu", label: "Mẫu in thử" },
  ],
};
