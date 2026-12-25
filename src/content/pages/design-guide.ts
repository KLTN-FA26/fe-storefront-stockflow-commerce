import type { PageText, Rich } from "../types";

/** A rule of the design tool's check, by the tool's own name for it, with the words the tool says it in. */
interface CheckedRule {
  rule: "OUTSIDE_PRINT_AREA" | "CROSSES_SAFE_AREA" | "ON_SEAM";
  /** The part of the template it is about. */
  name: string;
  verdict: string;
  why: string;
}

interface Piece {
  name: string;
  hint: string;
  /** What only somebody at the keyboard needs. */
  keys: string;
}

interface Decision {
  id: string;
  /** What is decided, in a word or two. */
  about: string;
  title: string;
  text: Rich;
}

interface DesignGuideContent extends PageText {
  /** The day the text was last changed. */
  updated: string;
  summary: string;
  start: { visitor: string; customer: string };
  /** The template of the opening, and the piece of its print one moves over it. */
  trial: {
    id: string;
    pass: { verdict: string; why: string };
    rules: readonly CheckedRule[];
    piece: Record<"star" | "sun", Piece>;
  };
  resolution: {
    title: string;
    note: string;
    pair: readonly { dpi: number; text: string }[];
  };
  files: {
    id: string;
    title: string;
    groups: readonly { name: string; formats: string; text: string }[];
  };
  /** What the check finds before a design is handed in: `fail` stops it, `note` does not. */
  checks: {
    id: string;
    title: string;
    groups: readonly { verdict: string; means: string; items: readonly string[] }[];
    depends: string;
  };
  decisions: readonly Decision[];
}

export const DESIGN_GUIDE: DesignGuideContent = {
  title: "Hướng dẫn thiết kế",
  seoTitle: "Hướng dẫn thiết kế bản in ly và túi",
  description:
    "Vùng in, vùng an toàn, đường nối, độ phân giải ảnh, định dạng tệp được nhận và những điểm công cụ thiết kế kiểm tra trước khi gửi duyệt.",
  updated: "2026-12-25",
  summary: "Quý khách thiết kế trong tài khoản, trên khuôn in của từng sản phẩm, rồi gửi duyệt.",
  start: { visitor: "Mở tài khoản", customer: "Tạo thiết kế mới" },
  trial: {
    id: "vung-in",
    pass: { verdict: "Đạt", why: "Không phát hiện vấn đề nào." },
    rules: [
      {
        rule: "OUTSIDE_PRINT_AREA",
        name: "Vùng in",
        verdict: "Lỗi",
        why: "Phần tử nằm ngoài vùng in và sẽ bị cắt mất.",
      },
      {
        rule: "CROSSES_SAFE_AREA",
        name: "Vùng an toàn",
        verdict: "Lưu ý",
        why: "Phần tử vượt vùng an toàn, có thể bị xén khi cắt.",
      },
      {
        rule: "ON_SEAM",
        name: "Đường nối",
        verdict: "Lỗi",
        why: "Phần tử nằm trên khe nối của ly, phần đó không được in.",
      },
    ],
    piece: {
      star: {
        name: "Ngôi sao bên trái",
        hint: "Kéo ngôi sao bên trái, hoặc dời bằng phím mũi tên",
        keys: "Giữ Shift để dời xa hơn, nhấn Enter để đưa về chỗ cũ.",
      },
      sun: {
        name: "Mặt trời bên trái",
        hint: "Kéo mặt trời bên trái, hoặc dời bằng phím mũi tên",
        keys: "Giữ Shift để dời xa hơn, nhấn Enter để đưa về chỗ cũ.",
      },
    },
  },
  resolution: {
    title: "Độ phân giải của ảnh",
    note: "Cùng một hình, phóng to so với bản in",
    pair: [
      { dpi: 72, text: "Ảnh chỉ đạt 72 DPI, thấp hơn mức tối thiểu 300 DPI." },
      {
        dpi: 300,
        text: "Mức tối thiểu của ảnh ở kích thước in thực tế, trừ khi khuôn in quy định khác.",
      },
    ],
  },
  files: {
    id: "tep-nhan",
    title: "Tệp được nhận",
    groups: [
      {
        name: "Ảnh đặt trên thiết kế",
        formats: "PNG, JPEG, WebP",
        text: "Tối đa 50 MB mỗi ảnh. Khuôn in có thể giới hạn thêm định dạng và dung lượng.",
      },
      {
        name: "Tệp gốc gửi kèm",
        formats: "AI, PDF, EPS, SVG, CDR",
        text: "Tối đa 20 tệp cho mỗi thiết kế, 50 MB mỗi tệp.",
      },
    ],
  },
  checks: {
    id: "kiem-truoc",
    title: "Kiểm tra trước khi gửi duyệt",
    groups: [
      {
        verdict: "Lỗi",
        means: "Sửa hết mới gửi duyệt được.",
        items: [
          "Ảnh có độ phân giải thấp hơn mức tối thiểu của khuôn in.",
          "Phần tử nằm ngoài vùng in hoặc nằm trên đường nối.",
          "Số màu vượt mức của công nghệ in.",
          "Có mực trắng, khi công nghệ in không có mực trắng.",
          "Có màu nền, trong khi chỉ in một mặt hoặc hai mặt ly.",
        ],
      },
      {
        verdict: "Lưu ý",
        means: "Vẫn gửi duyệt được.",
        items: ["Chữ quá nhỏ hoặc nét quá mảnh.", "Phần tử vượt ra ngoài vùng an toàn."],
      },
    ],
    depends:
      "Ảnh chuyển sắc hoặc phần trong suốt mà công nghệ không in được: tùy trường hợp, Quý khách phải sửa hoặc người duyệt xem lại.",
  },
  decisions: [
    {
      id: "ai-duyet",
      about: "Người duyệt",
      title: "Nhân viên kinh doanh xem trước, bộ phận sản xuất duyệt kỹ thuật.",
      text: "Thiết kế chưa đạt sẽ được trả lại kèm lý do; Quý khách sửa rồi gửi lại.",
    },
    {
      id: "mau-man-hinh",
      about: "Màu in",
      title: "Màu in theo mẫu in Quý khách đã\u00a0duyệt, không theo màn\u00a0hình.",
      text: "Màu có thể chênh lệch nhẹ giữa các lô in, hoặc giữa bản in và màn hình. Đây là đặc tính của công nghệ in, không được coi là hàng không phù hợp với hợp đồng.",
    },
    {
      id: "noi-dung",
      about: "Nội dung",
      title: "Quý khách chịu trách nhiệm về nội dung và hình ảnh của thiết kế.",
      text: "Trách nhiệm này gồm cả nhãn hiệu và quyền sở hữu trí tuệ. Xem [Điều khoản giao dịch](/dieu-khoan#thiet-ke).",
    },
  ],
};
