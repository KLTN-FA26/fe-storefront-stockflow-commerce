import { FACTS } from "../facts";

import type { FaqPageContent } from "../types";

const page = (href: string, label: string) => ({ href, label: `Xem ${label}` });

export const FAQ: FaqPageContent = {
  title: "Câu hỏi thường gặp",
  description:
    "Giải đáp về số lượng, thiết kế, mẫu in, báo giá, hợp đồng, thanh toán, giao hàng, trả hàng và tài khoản. Mỗi câu trả lời dẫn đến trang quy định.",
  updated: "2026-12-22",
  summary: ["Câu trả lời tóm tắt, kèm liên kết đến trang quy định đầy đủ."],
  groups: [
    {
      id: "so-luong",
      title: "Số lượng và thời gian",
      items: [
        {
          q: "Số lượng đặt hàng tối thiểu là bao nhiêu?",
          point: "Mỗi công nghệ in có số lượng nên đặt riêng.",
          a: "Đơn hàng không bị từ chối vì ít hơn số lượng nên đặt. Đơn giá được báo theo số thùng của từng mặt hàng.",
          link: page("/phuong-phap-in", "Công nghệ in"),
        },
        {
          q: "Thời gian in là bao lâu?",
          point: "Thời gian in tham khảo của từng công nghệ được ghi tại trang Công nghệ in.",
          a: "Hợp đồng ghi lịch của từng đợt giao hàng.",
          link: page("/phuong-phap-in", "Công nghệ in"),
        },
        {
          q: "Vì sao đặt hàng theo thùng?",
          point: "Hàng được lưu kho, xuất kho và giao theo nguyên thùng.",
          a: "Báo giá ghi số lượng theo thùng và đơn giá theo cái.",
          link: page("/san-pham#theo-thung", "Sản phẩm"),
        },
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế và mẫu in",
      items: [
        {
          q: "Cần gửi tệp thiết kế nào?",
          point: "Ảnh PNG, JPEG hoặc WebP, và tệp gốc nếu có.",
          a: "Ảnh cần đạt độ phân giải tối thiểu của khuôn in, mặc định 300 DPI. Tệp gốc được nhận là AI, PDF, EPS, SVG hoặc CDR.",
          link: page("/huong-dan-thiet-ke#tep-nhan", "Hướng dẫn thiết kế"),
        },
        {
          q: "Ai duyệt thiết kế?",
          point: "Nhân viên kinh doanh xem trước, bộ phận sản xuất duyệt kỹ thuật.",
          a: "Thiết kế chưa đạt được trả lại kèm lý do.",
          link: page("/huong-dan-thiet-ke#ai-duyet", "Hướng dẫn thiết kế"),
        },
        {
          q: "Có được duyệt mẫu in trước khi sản xuất hàng loạt không?",
          figure: `${FACTS.freeSampleRounds} lần`,
          point: `Có. Mặc định có ${FACTS.freeSampleRounds} lần in mẫu miễn phí cho mỗi mặt hàng.`,
          a: "Bộ phận sản xuất gửi ảnh và video mẫu in lên tài khoản. Sản xuất hàng loạt được thực hiện sau khi khách hàng duyệt mẫu in.",
          link: page("/mau-in-thu", "Duyệt mẫu in"),
        },
        {
          q: "Màu in có giống màu trên màn hình không?",
          point: "Màu in có thể chênh lệch nhẹ so với màn hình.",
          a: "Hình xem trước chỉ để tham khảo. Màu in căn cứ theo mẫu in khách hàng đã duyệt.",
          link: page("/huong-dan-thiet-ke#mau-man-hinh", "Hướng dẫn thiết kế"),
        },
      ],
    },
    {
      id: "bao-gia",
      title: "Báo giá và hợp đồng",
      items: [
        {
          q: "Báo giá có hiệu lực bao lâu?",
          figure: `${FACTS.quoteValidityDays} ngày`,
          point: `Báo giá lập theo yêu cầu của khách hàng có hiệu lực ${FACTS.quoteValidityDays} ngày.`,
          a: "Trường hợp báo giá ghi thời hạn khác, áp dụng theo báo giá.",
          link: page("/dieu-khoan#moc-thoi-gian", "Điều khoản giao dịch"),
        },
        {
          q: "Hợp đồng được ký như thế nào?",
          point: "Khách hàng ký bằng mã xác thực (OTP) gửi qua email, hoặc tải lên bản đã ký.",
          a: `Mã có hiệu lực trong ${FACTS.otpMinutes} phút. Chúng tôi ký sau khách hàng.`,
          link: page("/dieu-khoan#ky-dien-tu", "Điều khoản giao dịch"),
        },
        {
          q: "Xác minh hợp đồng bằng cách nào?",
          point: "Quét mã QR trên trang chứng nhận ký điện tử của hợp đồng.",
          a: "Mã QR mở trang xác minh hợp đồng.",
          link: page("/quy-trinh-dat-hang#xac-minh", "Quy trình đặt hàng"),
        },
      ],
    },
    {
      id: "thanh-toan",
      title: "Thanh toán",
      items: [
        {
          q: "Thanh toán bằng cách nào?",
          point: "Chuyển khoản ngân hàng theo các đợt thanh toán ghi trong hợp đồng.",
          a: "Số tài khoản và mã VietQR của từng đợt thanh toán hiển thị trên cổng khách hàng. Chúng tôi không thu tiền khi giao hàng.",
          link: page("/thanh-toan", "Thanh toán"),
        },
        {
          q: "Có được thanh toán sau khi giao hàng không?",
          point:
            "Có, khi bộ phận kế toán đã duyệt hạn mức công nợ của khách hàng, hoặc duyệt riêng hợp đồng đó.",
          a: "Khách hàng gửi đề nghị cấp hạn mức công nợ trên cổng khách hàng.",
          link: page("/thanh-toan#han-muc", "Thanh toán"),
        },
        {
          q: "Khi nào có hóa đơn?",
          point: "Sau mỗi lần giao hàng thành công, theo số lượng thực giao.",
          a: "Hóa đơn điện tử GTGT được gửi đến email nhận hóa đơn.",
          link: page("/thanh-toan#hoa-don", "Thanh toán"),
        },
        {
          q: "Hủy đơn hàng có mất phí không?",
          point: "Không, nếu chưa bắt đầu sản xuất hàng loạt.",
          a: "Khách hàng gửi yêu cầu hủy và được hoàn lại toàn bộ số tiền đã thanh toán. Sau đó, việc hủy cần có sự đồng ý của chúng tôi và có thể phát sinh phí.",
          link: page("/huy-don", "Hủy đơn hàng"),
        },
      ],
    },
    {
      id: "giao-hang",
      title: "Giao hàng",
      items: [
        {
          q: "Hàng được giao bằng phương tiện nào?",
          point: "Hàng được giao bằng xe của công ty, nguyên chuyến.",
          a: "Lịch giao theo từng đợt giao hàng trong hợp đồng. Đơn giá đã gồm vận chuyển, chưa gồm thuế GTGT.",
          link: page("/giao-hang", "Giao hàng"),
        },
        {
          q: "Theo dõi xe giao hàng ở đâu?",
          point: "Tại trang đơn hàng trong tài khoản.",
          a: "Trang hiển thị biển số xe và kết quả giao hàng của từng chuyến. Giờ xe rời kho và giờ đến nơi hiển thị sau khi tài xế xác nhận.",
          link: page("/giao-hang#theo-doi", "Giao hàng"),
        },
        {
          q: "Có thể đổi địa điểm giao hàng không?",
          point: "Có, sau khi ký hợp đồng và trước khi xe đầu tiên của đơn hàng rời kho.",
          a: "Khách hàng liên hệ nhân viên kinh doanh. Thay đổi được ghi trong phụ lục hợp đồng và có thể phát sinh phụ phí.",
          link: page("/giao-hang#doi-dia-chi", "Giao hàng"),
        },
      ],
    },
    {
      id: "su-co",
      title: "Sự cố và khiếu nại",
      ground: true,
      items: [
        {
          q: "Giao thiếu thùng được xử lý thế nào?",
          point: "Phần thiếu được giảm trừ khỏi hợp đồng, hoặc giao bù.",
          a: `Phần thiếu trong mức dung sai (mặc định ${FACTS.tolerancePercent}%) được giảm trừ. Khi thiếu nhiều hơn, hai bên thống nhất giao bù hoặc giảm trừ; nhân viên kinh doanh ghi nhận và thực hiện.`,
          link: page("/tra-hang-khieu-nai#giao-thieu", "Trả hàng và khiếu nại"),
        },
        {
          q: "Hàng lỗi được xử lý thế nào?",
          figure: `${FACTS.returnWindowDays} ngày`,
          point: `Khách hàng gửi yêu cầu trả hàng kèm ảnh trong ${FACTS.returnWindowDays} ngày kể từ ngày giao.`,
          a: "Khi yêu cầu được duyệt, chúng tôi nhận lại hàng và hoàn tiền cho phần hàng được chấp nhận. Phương án khắc phục khác thực hiện theo hợp đồng.",
          link: page("/tra-hang-khieu-nai", "Trả hàng và khiếu nại"),
        },
        {
          q: "Liên hệ với ai khi cần hỗ trợ?",
          point: "Nhân viên kinh doanh phụ trách, qua chat trong tài khoản.",
          a: `Thời gian làm việc: ${FACTS.chatDays}, ${FACTS.chatHours}.`,
          link: page("/lien-he", "Liên hệ"),
        },
      ],
    },
    {
      id: "tai-khoan",
      title: "Tài khoản",
      items: [
        {
          q: "Mở tài khoản bằng cách nào?",
          point: "Khách hàng gửi yêu cầu mở tài khoản doanh nghiệp.",
          a: "Nhân viên kinh doanh liên hệ và mở tài khoản.",
          link: { href: "/mo-tai-khoan", label: "Mở tài khoản doanh nghiệp" },
        },
        {
          q: "Quên mật khẩu thì làm thế nào?",
          point: "Chọn “Quên mật khẩu?” ở trang đăng nhập và nhập email đăng nhập.",
          a: "Nếu email thuộc một tài khoản đang hoạt động, chúng tôi gửi liên kết đặt lại mật khẩu. Liên kết dùng được một lần, trong 30 phút.",
          link: { href: "/portal/forgot-password", label: "Đặt lại mật khẩu" },
        },
      ],
    },
  ],
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt hàng" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
