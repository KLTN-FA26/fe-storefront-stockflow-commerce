import { FACTS } from "../facts";

import type { ProcessPageContent } from "../types";

export const ORDER_PROCESS: ProcessPageContent = {
  title: "Quy trình đặt hàng",
  description:
    "Các bước đặt hàng ly và túi in theo thiết kế: mở tài khoản, thiết kế, báo giá, hợp đồng, thanh toán, duyệt mẫu in, sản xuất hàng loạt, giao hàng nguyên chuyến và hóa đơn.",
  updated: "2026-12-22",
  summary: [
    "Quý khách thiết kế, yêu cầu báo giá và ký hợp đồng, sau đó thanh toán bằng chuyển khoản theo các đợt thanh toán ghi trong hợp đồng.",
  ],
  phases: [
    {
      title: "Thiết kế và báo giá",
      steps: [
        {
          id: "mo-tai-khoan",
          title: "Mở tài khoản doanh nghiệp",
          yours: true,
          who: "Quý khách gửi [yêu cầu mở tài khoản](/mo-tai-khoan). Chúng tôi phân công một nhân viên kinh doanh liên hệ và mở tài khoản.",
          get: "Tài khoản và một nhân viên kinh doanh phụ trách.",
        },
        {
          id: "thiet-ke",
          thing: "file",
          short: "Thiết kế",
          title: "Thiết kế và gửi duyệt",
          yours: true,
          who: "Quý khách thiết kế và gửi duyệt; nhân viên kinh doanh xem trước; bộ phận sản xuất duyệt kỹ thuật hoặc trả lại kèm lý do. Xem [Hướng dẫn thiết kế](/huong-dan-thiet-ke).",
          get: "Thiết kế được duyệt.",
        },
        {
          id: "bao-gia",
          title: "Yêu cầu và nhận báo giá",
          yours: true,
          who: "Quý khách gửi yêu cầu báo giá từ dự án thiết kế; nhân viên kinh doanh lập báo giá.",
          when: `Báo giá có hiệu lực ${FACTS.quoteValidityDays} ngày, trừ khi trên báo giá ghi thời hạn khác.`,
          get: "Báo giá theo thùng, ghi thuế GTGT của từng dòng; đơn giá đã gồm vận chuyển.",
        },
      ],
    },
    {
      title: "Hợp đồng",
      steps: [
        {
          id: "hop-dong",
          thing: "contract",
          short: "Hợp đồng",
          title: "Ký hợp đồng",
          yours: true,
          who: `Nhân viên kinh doanh gửi hợp đồng. Quý khách ký bằng mã xác thực (OTP) gửi qua email, có hiệu lực ${FACTS.otpMinutes} phút, hoặc tải lên bản đã ký; chúng tôi ký sau.`,
          when: `Mặc định ${FACTS.signDays} ngày kể từ ngày gửi hợp đồng.`,
          get: "Hợp đồng có chữ ký của hai bên, có thể [xác minh](#xac-minh) trực tuyến.",
        },
        {
          id: "tra-khi-ky",
          title: "Thanh toán khi ký hợp đồng (nếu có)",
          yours: true,
          who: "Quý khách thanh toán bằng chuyển khoản.",
          when: `Mặc định ${FACTS.signingInstallmentDays} ngày kể từ ngày ký hợp đồng.`,
          get: "Đơn hàng được xác nhận sau khi khoản này được thanh toán đủ.",
        },
      ],
    },
    {
      title: "Sản xuất và nhập kho",
      steps: [
        {
          id: "mau-in",
          thing: "sheet",
          short: "Mẫu in",
          title: "Duyệt mẫu in",
          yours: true,
          who: "Bộ phận sản xuất in mẫu, gửi ảnh và video; Quý khách duyệt từng mặt hàng. Xem [Duyệt mẫu in](/mau-in-thu).",
          when: `Hệ thống nhắc khi mẫu in chờ duyệt quá ${FACTS.sampleReminderDays} ngày.`,
          get: "Mẫu in đã duyệt, là căn cứ nghiệm thu chất lượng.",
        },
        {
          id: "in-hang-loat",
          thing: "cup",
          short: "Sản xuất",
          title: "Sản xuất hàng loạt",
          who: "Sản xuất hàng loạt được thực hiện sau khi Quý khách duyệt mẫu in. Bước in mẫu có thể được bỏ qua khi in lại mẫu đã sản xuất.",
          get: "Trạng thái đơn hàng được cập nhật trong tài khoản.",
        },
        {
          id: "nhap-kho",
          thing: "carton",
          short: "Nhập kho",
          title: "Nhập kho theo thùng",
          who: "Bộ phận kho nhận hàng theo nguyên thùng, mỗi thùng có một mã riêng.",
          get: "Hàng được giữ riêng cho đơn hàng của Quý khách.",
        },
      ],
    },
    {
      title: "Giao hàng và thanh toán",
      steps: [
        {
          id: "tra-truoc-giao",
          title: "Thanh toán trước khi giao hàng (nếu có)",
          yours: true,
          who: "Quý khách thanh toán bằng chuyển khoản.",
          when: "Trước khi hàng của đợt giao hàng rời kho. Hàng chỉ được giao sau khi khoản này được thanh toán đủ.",
        },
        {
          id: "giao-hang",
          thing: "truck",
          short: "Giao hàng",
          title: "Giao hàng nguyên chuyến",
          who: "Hàng được giao bằng xe của công ty. Xem [Giao hàng](/giao-hang).",
          when: "Theo lịch của từng đợt giao hàng trong hợp đồng.",
          get: "Biển số xe và kết quả giao hàng trong tài khoản; biên bản giao nhận hàng hóa.",
        },
        {
          id: "hoa-don",
          title: "Hóa đơn điện tử",
          who: "Hóa đơn được lập sau mỗi lần giao hàng thành công.",
          get: "Hóa đơn GTGT theo số lượng thực giao, gửi đến email nhận hóa đơn.",
        },
        {
          id: "tra-sau-giao",
          title: "Thanh toán sau khi giao hàng (nếu được duyệt hạn mức công nợ)",
          yours: true,
          who: "Quý khách thanh toán bằng chuyển khoản.",
          when: "Theo số ngày ghi trong hợp đồng. Hệ thống nhắc trước 3 ngày nếu thời hạn dài hơn 3 ngày, vào ngày đến hạn và khi quá hạn.",
        },
      ],
    },
  ],
  sections: [
    {
      id: "cham",
      title: "Nguyên nhân làm chậm tiến độ đơn hàng",
      blocks: [
        {
          kind: "list",
          items: [
            "Thiết kế bị trả lại và chưa được gửi lại.",
            "Hợp đồng chưa được ký.",
            "Khoản đến hạn chưa được thanh toán.",
            "Mẫu in chưa được duyệt.",
          ],
        },
      ],
    },
    {
      id: "xac-minh",
      title: "Xác minh hợp đồng",
      blocks: [
        {
          kind: "p",
          text: "Trang chứng nhận ký điện tử đính kèm hợp đồng có mã QR. Quý khách quét mã QR để mở trang xác minh. Trang này hiển thị số hợp đồng, tên hai bên, trạng thái, thời điểm ký của mỗi bên và mã băm của tệp; không hiển thị số tiền. Quý khách cũng có thể tải tệp hợp đồng lên trang này để kiểm tra tính toàn vẹn của tệp.",
        },
      ],
    },
  ],
  related: [
    { href: "/thanh-toan", label: "Thanh toán" },
    { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
  ],
};
