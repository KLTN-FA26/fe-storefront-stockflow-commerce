import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

/**
 * An answer reads as one sentence from the small words before the figure to the point's full stop; the page sets the
 * figure as large as its field, or the point where there is no figure. What follows is `a`.
 */
export interface FaqItem {
  /** Its place in the page's address, so that an answer can be sent to somebody. */
  id: string;
  q: string;
  before?: string;
  /** One line, or two where the words are long. */
  figure?: readonly string[];
  point: string;
  a: Rich;
  /** The page that settles the matter: the answer stands in its colour. */
  link: { href: string; label: string };
}

export interface FaqGroup {
  id: string;
  title: string;
  items: readonly FaqItem[];
}

export interface Faq extends PageText {
  /** The day the text was last changed. */
  updated: string;
  groups: readonly FaqGroup[];
}

const see = (href: string, label: string) => ({ href, label: `Xem ${label}` });

/** The questions whose figures are the back end's own (content/faq/print-answers.ts); here is what is true without them. */
export const PRINT_QUESTIONS = { minimum: "toi-thieu", leadTime: "thoi-gian-in" } as const;

export const FAQ: Faq = {
  title: "Câu hỏi thường gặp",
  seoTitle: "Câu hỏi thường gặp khi đặt in ly và túi",
  description:
    "Giải đáp về số lượng, thiết kế, mẫu in, báo giá, hợp đồng, thanh toán, giao hàng, trả hàng và tài khoản. Mỗi câu trả lời dẫn đến trang quy định.",
  updated: "2026-12-25",
  groups: [
    {
      id: "so-luong",
      title: "Số lượng và thời gian",
      items: [
        {
          id: PRINT_QUESTIONS.minimum,
          q: "Đặt hàng tối thiểu bao nhiêu?",
          point: "Mỗi công nghệ in có số lượng nên đặt riêng.",
          a: "Đặt ít hơn vẫn được nhận. Số thùng tối thiểu tùy từng mặt hàng và được báo khi tiếp nhận yêu cầu; dưới số này cần nhân viên kinh doanh đồng ý.",
          link: see("/phuong-phap-in#so-luong", "Số lượng và thời gian in"),
        },
        {
          id: PRINT_QUESTIONS.leadTime,
          q: "Thời gian in là bao lâu?",
          point: "Thời gian in tham khảo của từng công nghệ được ghi tại trang Công nghệ in.",
          a: "Lịch của từng đợt giao hàng được ghi trong hợp đồng.",
          link: see("/phuong-phap-in#so-luong", "Số lượng và thời gian in"),
        },
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế và mẫu in",
      items: [
        {
          id: "tep-thiet-ke",
          q: "Cần gửi tệp thiết kế nào?",
          before: "Ảnh PNG, JPEG hoặc WebP, từ",
          figure: ["300 DPI"],
          point: "ở kích thước in thực tế.",
          a: "Đây là mức tối thiểu mặc định của khuôn in. Tệp gốc, nếu có, được nhận là AI, PDF, EPS, SVG hoặc CDR.",
          link: see("/huong-dan-thiet-ke#tep-nhan", "Tệp được nhận"),
        },
        {
          id: "nguoi-duyet",
          q: "Ai duyệt thiết kế?",
          point: "Nhân viên kinh doanh, rồi đến bộ phận sản xuất.",
          a: "Bộ phận sản xuất kiểm tra phần kỹ thuật in. Nếu cần sửa, khách hàng nhận lại thiết kế kèm lý do.",
          link: see("/huong-dan-thiet-ke#ai-duyet", "Hướng dẫn thiết kế"),
        },
        {
          id: "mau-in",
          q: "Có được duyệt mẫu in trước không?",
          before: "Có. Mặc định",
          figure: [`${FACTS.freeSampleRounds} lần`],
          point: "in mẫu không tính phí, cho từng mặt hàng.",
          a: "Khách hàng xem ảnh và video của mẫu in trong tài khoản rồi trả lời. Khi in lại mẫu đã sản xuất, bước này có thể được bỏ qua.",
          link: see("/mau-in-thu", "Duyệt mẫu in"),
        },
        {
          id: "mau-sac",
          q: "Màu in có giống màn hình không?",
          point: "Có thể lệch nhẹ; hình trên màn hình chỉ để tham khảo.",
          a: "Màu chuẩn là màu của mẫu in khách hàng đã duyệt.",
          link: see("/huong-dan-thiet-ke#mau-man-hinh", "Màu trên màn hình và màu in"),
        },
      ],
    },
    {
      id: "bao-gia",
      title: "Báo giá và hợp đồng",
      items: [
        {
          id: "nhan-bao-gia",
          q: "Nhận báo giá bằng cách nào?",
          point: "Mở dự án thiết kế trong tài khoản, chọn “Xin báo giá” ở bản đã duyệt.",
          a: "Nhân viên kinh doanh gửi báo giá về tài khoản. Khách hàng chưa có tài khoản thì [mở tài khoản](/mo-tai-khoan) trước.",
          link: see("/quy-trinh-dat-hang#bao-gia", "Yêu cầu và nhận báo giá"),
        },
        {
          id: "cach-tinh-gia",
          q: "Giá được tính như thế nào?",
          figure: ["Theo", "thùng,"],
          point: "kèm giá tính ra mỗi cái.",
          a: "Vận chuyển đã nằm trong đơn giá; thuế GTGT tính thêm. Phí khuôn, bản in (nếu có) là một dòng riêng trên báo giá.",
          link: see("/san-pham#theo-thung", "Đặt hàng theo thùng"),
        },
        {
          id: "hieu-luc",
          q: "Báo giá có hiệu lực bao lâu?",
          figure: [`${FACTS.quoteValidityDays} ngày`],
          point: "kể từ ngày lập báo giá.",
          a: "Trên báo giá ghi thời hạn khác thì tính theo thời hạn đó.",
          link: see("/dieu-khoan#moc-thoi-gian", "Thời hạn"),
        },
        {
          id: "ky-hop-dong",
          q: "Hợp đồng được ký như thế nào?",
          point: "Trong tài khoản, bằng mã xác thực (OTP) gửi đến email.",
          a: "Khách hàng cũng có thể tải lên bản đã ký. Chúng tôi ký sau; hợp đồng đủ hai chữ ký [xác minh được bằng mã QR](/quy-trinh-dat-hang#xac-minh).",
          link: see("/dieu-khoan#ky-dien-tu", "cách ký hợp đồng"),
        },
      ],
    },
    {
      id: "thanh-toan",
      title: "Thanh toán",
      items: [
        {
          id: "cach-thanh-toan",
          q: "Thanh toán bằng cách nào?",
          figure: ["Chuyển", "khoản"],
          point: "theo các đợt thanh toán ghi trong hợp đồng.",
          a: "Số tài khoản và mã VietQR (nếu có) của từng đợt nằm ở trang đơn hàng. Tài xế không thu tiền hàng.",
          link: see("/thanh-toan", "Thanh toán"),
        },
        {
          id: "hoa-don",
          q: "Khi nào có hóa đơn?",
          point: "Sau từng lần giao hàng thành công, tính theo số hàng thực nhận.",
          a: "Hóa đơn điện tử GTGT đến email nhận hóa đơn trong hồ sơ doanh nghiệp.",
          link: see("/thanh-toan#hoa-don", "Hóa đơn"),
        },
        {
          id: "tra-sau",
          q: "Có được thanh toán sau khi giao hàng không?",
          figure: ["Có,"],
          point: "khi khách hàng có hạn mức công nợ, hoặc hợp đồng đó được duyệt riêng.",
          a: "Bộ phận kế toán duyệt cả hai. Khách hàng gửi đề nghị cấp hạn mức trong tài khoản.",
          link: see("/thanh-toan#han-muc", "Hạn mức công nợ"),
        },
        {
          id: "huy-don",
          q: "Hủy đơn hàng có mất phí không?",
          figure: ["Không,"],
          point: "nếu chưa bắt đầu sản xuất hàng loạt.",
          a: "Số tiền đã trả được hoàn đủ. Khi đã in hàng loạt, đơn hàng chỉ hủy được nếu chúng tôi đồng ý, và có thể có phí hủy.",
          link: see("/huy-don", "Hủy đơn hàng"),
        },
      ],
    },
    {
      id: "giao-hang",
      title: "Giao hàng",
      items: [
        {
          id: "xe-giao-hang",
          q: "Hàng được giao bằng xe nào?",
          figure: ["Xe của", "công ty,"],
          point: "nguyên chuyến, theo lịch từng đợt trong hợp đồng.",
          a: "Đơn giá đã tính cả phí vận chuyển.",
          link: see("/giao-hang", "Giao hàng"),
        },
        {
          id: "theo-doi-xe",
          q: "Theo dõi xe ở đâu?",
          point: "Trong tài khoản, ở trang của đơn hàng.",
          a: "Mỗi chuyến có biển số xe và kết quả giao hàng. Giờ rời kho và giờ đến nơi hiện ra sau khi tài xế xác nhận.",
          link: see("/giao-hang#theo-doi", "Theo dõi xe"),
        },
        {
          id: "doi-dia-diem",
          q: "Có thể đổi địa điểm giao hàng không?",
          figure: ["Có,"],
          point: "miễn là chưa có xe nào của đơn hàng rời kho.",
          a: "Trước khi ký, khách hàng gửi yêu cầu chỉnh sửa và nhận bản hợp đồng mới. Sau khi ký, thay đổi được ghi bằng phụ lục và có thể có phụ phí.",
          link: see("/giao-hang#doi-dia-chi", "Đổi địa điểm giao hàng"),
        },
      ],
    },
    {
      id: "su-co",
      title: "Sự cố và khiếu nại",
      items: [
        {
          id: "giao-thieu",
          q: "Giao thiếu thùng được xử lý thế nào?",
          point: "Phần thiếu được giảm trừ khỏi hợp đồng, hoặc giao bù.",
          a: `Thiếu trong dung sai, mặc định ${FACTS.tolerancePercent}%, thì giảm trừ. Thiếu nhiều hơn, khách hàng chọn giao bù hoặc giảm trừ và báo nhân viên kinh doanh trong ${FACTS.shortfallChoiceDays} ngày kể từ ngày giao. Quá thời hạn này, số thùng thiếu được giảm trừ.`,
          link: see("/tra-hang-khieu-nai#giao-thieu", "Giao thiếu thùng"),
        },
        {
          id: "hang-loi",
          q: "Hàng lỗi được xử lý thế nào?",
          before: "Gửi yêu cầu trả hàng kèm ảnh trong",
          figure: [`${FACTS.returnWindowDays} ngày`],
          point: "kể từ ngày giao.",
          a: "Khi yêu cầu được duyệt, chúng tôi nhận lại hàng và hoàn tiền cho phần hàng được chấp nhận.",
          link: see("/tra-hang-khieu-nai", "Trả hàng và khiếu nại"),
        },
        {
          id: "ho-tro",
          q: "Liên hệ với ai khi cần hỗ trợ?",
          point: "Nhân viên kinh doanh phụ trách, qua chat trong tài khoản.",
          a: `Thời gian làm việc: ${FACTS.chatDays}, ${FACTS.chatHours}.`,
          link: see("/lien-he", "Liên hệ"),
        },
      ],
    },
    {
      id: "tai-khoan",
      title: "Tài khoản",
      items: [
        {
          id: "mo-tai-khoan",
          q: "Mở tài khoản bằng cách nào?",
          point: "Gửi biểu mẫu mở tài khoản doanh nghiệp trên website này.",
          a: "Nhân viên kinh doanh liên hệ để tư vấn. Khi tài khoản được mở, khách hàng nhận email để đặt mật khẩu.",
          link: { href: "/mo-tai-khoan", label: "Mở tài khoản doanh nghiệp" },
        },
        {
          id: "quen-mat-khau",
          q: "Quên mật khẩu thì làm thế nào?",
          point: "Chọn “Quên mật khẩu?” ở trang đăng nhập và nhập email đăng nhập.",
          a: "Nếu email thuộc một tài khoản đang hoạt động, chúng tôi gửi liên kết đặt lại mật khẩu. Liên kết dùng được một lần, trong 30 phút.",
          link: { href: "/portal/forgot-password", label: "Đặt lại mật khẩu" },
        },
      ],
    },
  ],
};
