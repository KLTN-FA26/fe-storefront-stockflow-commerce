import type { ReadingPageContent } from "../types";

/** The three lines of a template a designer must read, with what the check does about each. */
export const TEMPLATE_PARTS = [
  { name: "Vùng in", text: "Mọi chi tiết phải nằm trong vùng này." },
  { name: "Vùng an toàn", text: "Hệ thống cảnh báo khi chi tiết vượt ra ngoài vùng này." },
  { name: "Đường nối", text: "Chi tiết nằm trên đường nối không in được." },
] as const;

export const DESIGN_GUIDE: ReadingPageContent = {
  title: "Hướng dẫn thiết kế",
  description:
    "Định dạng tệp thiết kế được nhận, nội dung hệ thống kiểm tra trước khi gửi duyệt, quy trình duyệt và chênh lệch màu sắc giữa bản in và màn hình.",
  updated: "2026-12-22",
  summary: [
    "Quý khách thiết kế trong tài khoản, trên khuôn in của từng sản phẩm, rồi gửi duyệt.",
    "Ảnh cần đạt độ phân giải tối thiểu của khuôn in, mặc định 300 DPI ở kích thước in thực tế.",
  ],
  sections: [
    {
      id: "tep-nhan",
      title: "Tệp được nhận",
      point: "Mỗi tệp tải lên có dung lượng tối đa 50 MB.",
      blocks: [
        {
          kind: "choices",
          items: [
            {
              title: "Ảnh đặt trên thiết kế",
              figure: "PNG, JPEG, WebP",
              text: "Một số khuôn in chỉ nhận một vài định dạng trong số này và quy định mức dung lượng thấp hơn cho ảnh.",
            },
            {
              title: "Tệp gốc gửi kèm thiết kế",
              figure: "AI, PDF, EPS, SVG, CDR",
              text: "Tối đa 20 tệp cho mỗi thiết kế.",
            },
          ],
        },
        {
          kind: "p",
          text: "Khi Quý khách tải tệp lên, hệ thống kiểm tra định dạng, dung lượng và từ chối ngay tệp không đạt.",
        },
      ],
    },
    {
      id: "vung-in",
      title: "Khuôn in",
      point: "Khuôn in có ba phần cần đối chiếu: vùng in, vùng an toàn và đường nối.",
      slot: "template",
    },
    {
      id: "kiem-truoc",
      title: "Kiểm tra trước khi gửi duyệt",
      ground: true,
      point: "Quý khách cần sửa hết các lỗi bắt buộc trước khi gửi duyệt.",
      blocks: [
        {
          kind: "choices",
          items: [
            {
              title: "Bắt buộc sửa",
              items: [
                "Ảnh có độ phân giải thấp hơn mức tối thiểu của khuôn in.",
                "Chi tiết nằm ngoài vùng in.",
                "Số màu vượt mức của công nghệ in, hoặc dùng mực trắng khi công nghệ in không có mực trắng.",
                "Thiết kế có nền khi in theo khung một mặt hoặc hai mặt của ly.",
                "Chi tiết nằm trên đường nối, là phần không in được.",
              ],
            },
            {
              title: "Tùy công nghệ in",
              items: [
                "Ảnh chuyển sắc hoặc phần trong suốt, khi công nghệ chỉ in mảng màu đặc: bắt buộc sửa, hoặc được đánh dấu để người duyệt kiểm tra.",
              ],
            },
            {
              title: "Không bắt buộc sửa",
              items: [
                "Chữ quá nhỏ, nét quá mảnh hoặc chi tiết vượt ra ngoài vùng an toàn: hệ thống cảnh báo.",
                "Chi tiết nằm trên phần nối in chồng, nơi màu có thể đậm hơn: hệ thống ghi chú.",
              ],
            },
          ],
        },
      ],
    },
    {
      id: "ai-duyet",
      title: "Quy trình duyệt",
      point: "Nhân viên kinh doanh xem trước, sau đó bộ phận sản xuất duyệt kỹ thuật.",
      blocks: [
        {
          kind: "handover",
          steps: [
            { who: "customer", title: "Gửi thiết kế" },
            {
              who: "company",
              by: "Nhân viên kinh doanh phụ trách",
              title: "Xem trước",
            },
            {
              who: "company",
              by: "Bộ phận sản xuất",
              title: "Duyệt kỹ thuật",
            },
          ],
        },
        {
          kind: "p",
          text: "Thiết kế chưa đạt được trả lại kèm lý do; Quý khách chỉnh sửa rồi gửi lại.",
        },
      ],
    },
    {
      id: "mau-man-hinh",
      title: "Màu trên màn hình và màu in",
      point: "Màu in căn cứ theo [mẫu in](/mau-in-thu) Quý khách đã duyệt.",
      blocks: [
        {
          kind: "p",
          text: "Hình xem trước phẳng và 3D chỉ để tham khảo. Chênh lệch nhẹ về màu sắc giữa các lô in, hoặc giữa bản in và màn hình, là đặc tính của công nghệ in và không được coi là hàng không phù hợp với hợp đồng.",
        },
      ],
    },
    {
      id: "noi-dung",
      title: "Nội dung thiết kế",
      point: "Quý khách chịu trách nhiệm về thiết kế giao cho chúng tôi in.",
      blocks: [
        {
          kind: "p",
          text: "Trách nhiệm này bao gồm nội dung, hình ảnh, nhãn hiệu và quyền sở hữu trí tuệ đối với thiết kế.",
        },
      ],
    },
  ],
  related: [
    { href: "/phuong-phap-in", label: "Công nghệ in" },
    { href: "/mau-in-thu", label: "Duyệt mẫu in" },
  ],
};
