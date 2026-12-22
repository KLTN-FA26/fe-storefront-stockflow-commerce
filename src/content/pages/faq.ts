import { FACTS } from "../facts";

import type { FaqPageContent } from "../types";

const page = (href: string, label: string) => ({ href, label: `Xem ${label}` });

export const FAQ: FaqPageContent = {
  title: "Câu hỏi thường gặp",
  description:
    "Trả lời ngắn về số lượng, thiết kế, mẫu in, báo giá, hợp đồng, thanh toán, giao hàng, trả hàng và tài khoản. Mỗi câu dẫn tới trang quy định.",
  updated: "2026-12-22",
  summary: ["Câu trả lời ngắn, kèm trang ghi đầy đủ quy định."],
  groups: [
    {
      id: "so-luong",
      title: "Số lượng và thời gian",
      items: [
        {
          q: "Đặt ít nhất bao nhiêu?",
          a: "Mỗi cách in có số lượng nên đặt riêng, ghi ở trang Cách in; đơn không bị từ chối vì ít hơn con số đó. Mỗi mặt hàng trên báo giá có số thùng tối thiểu theo bậc giá thấp nhất.",
          link: page("/phuong-phap-in", "Cách in"),
        },
        {
          q: "In mất bao lâu?",
          a: "Thời gian in tham khảo của từng cách in ghi ở trang Cách in. Lịch giao của đơn ghi trong hợp đồng, theo từng đợt giao.",
          link: page("/phuong-phap-in", "Cách in"),
        },
        {
          q: "Vì sao bán theo thùng?",
          a: "Kho giữ, xuất và giao hàng theo nguyên thùng. Số lượng trên báo giá là số thùng; đơn giá ghi theo cái.",
          link: page("/san-pham#theo-thung", "Sản phẩm nhận in"),
        },
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế và mẫu in",
      items: [
        {
          q: "Tôi cần gửi tệp gì?",
          a: "Ảnh PNG, JPEG hoặc WebP đạt độ phân giải tối thiểu của khuôn (mặc định 300 DPI), và tệp gốc AI, PDF, EPS, SVG hoặc CDR nếu có.",
          link: page("/huong-dan-thiet-ke#tep-nhan", "Gửi thiết kế"),
        },
        {
          q: "Ai duyệt thiết kế?",
          a: "Sale xem trước, điều phối sản xuất duyệt kỹ thuật. Thiết kế bị trả về luôn kèm lý do.",
          link: page("/huong-dan-thiet-ke#ai-duyet", "Gửi thiết kế"),
        },
        {
          q: "Có được xem mẫu trước khi in hàng loạt không?",
          a: `Có. Điều phối sản xuất gửi ảnh và video mẫu in lên tài khoản; thường chỉ in hàng loạt sau khi bạn duyệt. Hợp đồng mặc định có ${FACTS.freeSampleRounds} vòng in mẫu miễn phí.`,
          link: page("/mau-in-thu", "Mẫu in thử"),
        },
        {
          q: "Màu in có giống màn hình không?",
          a: "Hình xem trước để tham khảo; màu in thật có thể khác màn hình. Màu in theo mẫu in bạn đã duyệt.",
          link: page("/huong-dan-thiet-ke#mau-man-hinh", "Gửi thiết kế"),
        },
      ],
    },
    {
      id: "bao-gia",
      title: "Báo giá và hợp đồng",
      items: [
        {
          q: "Báo giá có hiệu lực bao lâu?",
          a: `Báo giá lập từ yêu cầu của bạn có hiệu lực ${FACTS.quoteValidityDays} ngày, trừ khi Sale đổi.`,
          link: page("/dieu-khoan#moc-thoi-gian", "Điều khoản giao dịch"),
        },
        {
          q: "Ký hợp đồng thế nào?",
          a: `Bằng mã một lần gửi về email (dùng trong ${FACTS.otpMinutes} phút), hoặc tải lên bản đã ký. Công ty ký sau bạn.`,
          link: page("/dieu-khoan#ky-dien-tu", "Điều khoản giao dịch"),
        },
        {
          q: "Làm sao kiểm một hợp đồng là thật?",
          a: "Quét mã QR trên trang chứng thực chữ ký của hợp đồng để mở trang xác minh.",
          link: page("/quy-trinh-dat-hang#xac-minh", "Quy trình đặt in"),
        },
      ],
    },
    {
      id: "thanh-toan",
      title: "Thanh toán",
      items: [
        {
          q: "Trả tiền thế nào?",
          a: "Chuyển khoản ngân hàng theo các khoản thanh toán của hợp đồng. Số tài khoản và mã VietQR của từng khoản hiện trong tài khoản. Không thu tiền khi giao hàng.",
          link: page("/thanh-toan", "Thanh toán"),
        },
        {
          q: "Có trả sau khi giao được không?",
          a: "Được, khi kế toán đã duyệt hạn mức công nợ cho doanh nghiệp bạn, hoặc duyệt riêng hợp đồng đó. Bạn gửi đề nghị cấp hạn mức trong tài khoản.",
          link: page("/thanh-toan#han-muc", "Thanh toán"),
        },
        {
          q: "Khi nào có hoá đơn?",
          a: "Sau mỗi lần giao thành công, theo số lượng thực giao; ngày hoá đơn thường là ngày giao. Hoá đơn gửi về email nhận hoá đơn.",
          link: page("/thanh-toan#hoa-don", "Thanh toán"),
        },
        {
          q: "Huỷ đơn có mất phí không?",
          a: "Không, nếu in hàng loạt chưa bắt đầu: bạn gửi yêu cầu huỷ và được hoàn toàn bộ. Sau đó đơn chỉ huỷ khi công ty đồng ý và có thể có phí.",
          link: page("/huy-don", "Huỷ đơn"),
        },
      ],
    },
    {
      id: "giao-hang",
      title: "Giao hàng",
      items: [
        {
          q: "Giao bằng gì?",
          a: "Xe của công ty, nguyên chuyến, theo các đợt giao ghi trong hợp đồng. Giá đã gồm vận chuyển.",
          link: page("/giao-hang", "Giao hàng"),
        },
        {
          q: "Tôi theo dõi xe thế nào?",
          a: "Trang đơn hàng hiện biển số xe và kết quả giao của từng chuyến; giờ xe rời kho và tới nơi hiện khi tài xế bấm bước đó.",
          link: page("/giao-hang#theo-doi", "Giao hàng"),
        },
        {
          q: "Đổi địa chỉ giao được không?",
          a: "Được, qua Sale, tới trước khi xe đầu tiên chở hàng của đơn nhận hàng. Thay đổi ghi vào phụ lục hợp đồng và có thể có phụ phí.",
          link: page("/giao-hang#doi-dia-chi", "Giao hàng"),
        },
      ],
    },
    {
      id: "su-co",
      title: "Sự cố",
      items: [
        {
          q: "Giao thiếu thùng thì sao?",
          a: `Trang đơn hàng và khung chat hiện thẻ “Giao thiếu”. Thiếu trong mức dung sai (mặc định ${FACTS.tolerancePercent}%) thì bớt khỏi hợp đồng; thiếu nhiều hơn, Sale chọn giao bù hoặc bớt.`,
          link: page("/tra-hang-khieu-nai#giao-thieu", "Trả hàng và khiếu nại"),
        },
        {
          q: "Hàng lỗi thì sao?",
          a: `Báo trong ${FACTS.returnWindowDays} ngày kể từ ngày giao, kèm ảnh, ở mục Trả hàng trong tài khoản. Chỉ nhận trả khi hàng có lỗi, không nhận trả vì đổi ý.`,
          link: page("/tra-hang-khieu-nai", "Trả hàng và khiếu nại"),
        },
        {
          q: "Tôi nói chuyện với ai?",
          a: `Sale phụ trách doanh nghiệp bạn, qua chat trong tài khoản, ${FACTS.chatDays}, ${FACTS.chatHours}.`,
          link: page("/lien-he", "Liên hệ"),
        },
      ],
    },
    {
      id: "tai-khoan",
      title: "Tài khoản",
      items: [
        {
          q: "Làm sao có tài khoản?",
          a: "Gửi yêu cầu mở tài khoản doanh nghiệp. Sale liên hệ lại và mở tài khoản; không có tự đăng ký.",
          link: { href: "/mo-tai-khoan", label: "Mở tài khoản doanh nghiệp" },
        },
        {
          q: "Quên mật khẩu thì sao?",
          a: "Bấm “Quên mật khẩu?” ở trang đăng nhập và nhập email đăng nhập. Nếu email thuộc một tài khoản đang hoạt động, chúng tôi gửi link đặt lại mật khẩu, dùng một lần trong 30 phút.",
          link: { href: "/portal/forgot-password", label: "Đặt lại mật khẩu" },
        },
      ],
    },
  ],
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt in" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
