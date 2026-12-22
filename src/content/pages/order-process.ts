import { FACTS } from "../facts";

import type { ProcessPageContent } from "../types";

export const ORDER_PROCESS: ProcessPageContent = {
  title: "Quy trình đặt in",
  description:
    "Các bước của một đơn in ly và túi: mở tài khoản, thiết kế, báo giá, hợp đồng, thanh toán, mẫu in, in hàng loạt, giao nguyên xe, hoá đơn.",
  updated: "2026-12-22",
  summary: [
    "Không có giỏ hàng: bạn thiết kế, xin báo giá, ký hợp đồng, rồi trả tiền theo các khoản ghi trong hợp đồng.",
  ],
  phases: [
    {
      title: "Thiết kế và báo giá",
      steps: [
        {
          id: "mo-tai-khoan",
          title: "Mở tài khoản doanh nghiệp",
          yours: true,
          who: "Bạn gửi [yêu cầu mở tài khoản](/mo-tai-khoan). Quản lý kinh doanh giao cho một Sale; Sale liên hệ và mở tài khoản.",
          get: "Tài khoản và một Sale phụ trách.",
        },
        {
          id: "thiet-ke",
          thing: "file",
          short: "Thiết kế",
          title: "Thiết kế và gửi duyệt",
          yours: true,
          who: "Bạn thiết kế; Sale xem trước; điều phối sản xuất duyệt kỹ thuật hoặc trả về kèm lý do. Xem [Gửi thiết kế](/huong-dan-thiet-ke).",
          get: "Thiết kế đã duyệt.",
        },
        {
          id: "bao-gia",
          title: "Xin và nhận báo giá",
          yours: true,
          who: "Bạn gửi yêu cầu báo giá từ dự án thiết kế; Sale lập báo giá.",
          when: `Báo giá lập từ yêu cầu có hiệu lực ${FACTS.quoteValidityDays} ngày, trừ khi Sale đổi.`,
          get: "Báo giá theo thùng, VAT từng dòng, giá đã gồm vận chuyển.",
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
          who: `Sale gửi hợp đồng. Bạn ký bằng mã gửi về email (dùng trong ${FACTS.otpMinutes} phút) hoặc tải lên bản đã ký; công ty ký sau.`,
          when: `Ngày cần ký mặc định ${FACTS.signDays} ngày sau khi gửi.`,
          get: "Bản hợp đồng hai bên đã ký, có trang [xác minh](#xac-minh).",
        },
        {
          id: "tra-khi-ky",
          title: "Trả khoản thanh toán khi ký (nếu hợp đồng có)",
          yours: true,
          who: "Bạn chuyển khoản.",
          when: `Mặc định ${FACTS.signingInstallmentDays} ngày kể từ ngày ký.`,
          get: "Trả đủ các khoản thanh toán khi ký là điều kiện để đơn được xác nhận.",
        },
      ],
    },
    {
      title: "In và nhập kho",
      steps: [
        {
          id: "mau-in",
          thing: "sheet",
          short: "Mẫu in",
          title: "Duyệt mẫu in",
          yours: true,
          who: "Xưởng in mẫu; điều phối sản xuất gửi ảnh, video; bạn duyệt từng mặt hàng. Xem [Mẫu in thử](/mau-in-thu).",
          when: `Nhắc bạn khi vòng mẫu chờ quá ${FACTS.sampleReminderDays} ngày.`,
          get: "Mẫu in đã duyệt, căn cứ nghiệm thu chất lượng.",
        },
        {
          id: "in-hang-loat",
          thing: "cup",
          short: "In hàng loạt",
          title: "In hàng loạt",
          who: "Xưởng của công ty in, thường sau khi mọi mặt hàng đã duyệt mẫu. Điều phối sản xuất có thể bỏ bước mẫu kèm lý do, ví dụ khi in lại mẫu đã sản xuất.",
          get: "Trạng thái đơn trong tài khoản.",
        },
        {
          id: "nhap-kho",
          thing: "carton",
          short: "Nhập kho",
          title: "Nhập kho theo thùng",
          who: "Kho nhận hàng theo nguyên thùng, mỗi thùng một mã.",
          get: "Hàng được giữ cho đơn của bạn.",
        },
      ],
    },
    {
      title: "Giao hàng và thanh toán",
      steps: [
        {
          id: "tra-truoc-giao",
          title: "Trả khoản trước giao (nếu hợp đồng có)",
          yours: true,
          who: "Bạn chuyển khoản.",
          when: "Trước khi hàng của đợt giao lên xe. Chưa trả đủ thì hàng của đợt giao đó chưa đi.",
        },
        {
          id: "giao-hang",
          thing: "truck",
          short: "Giao hàng",
          title: "Giao nguyên xe theo đợt giao",
          who: "Kho xếp hàng lên xe của công ty. Xem [Giao hàng](/giao-hang).",
          when: "Theo lịch từng đợt giao trong hợp đồng.",
          get: "Biển số xe và kết quả giao trong tài khoản; biên bản giao nhận của đợt giao.",
        },
        {
          id: "hoa-don",
          title: "Hoá đơn điện tử",
          who: "Hệ thống lập sau mỗi lần giao thành công.",
          get: "Hoá đơn VAT theo số lượng thực giao, gửi về email nhận hoá đơn.",
        },
        {
          id: "tra-sau-giao",
          title: "Trả khoản sau giao (nếu có hạn mức công nợ)",
          yours: true,
          who: "Bạn chuyển khoản.",
          when: "Theo số ngày ghi trong hợp đồng. Nhắc 3 ngày trước hạn và đúng ngày hạn.",
        },
      ],
    },
  ],
  sections: [
    {
      id: "cham",
      title: "Điều gì làm đơn chậm",
      blocks: [
        {
          kind: "list",
          items: [
            "Thiết kế bị trả về và chưa gửi lại.",
            "Hợp đồng chưa ký.",
            "Khoản thanh toán đến hạn chưa trả.",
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
          text: "Trang chứng thực chữ ký của hợp đồng có mã QR. Quét mã QR để mở trang xác minh: trang cho biết số hợp đồng, tên hai bên, trạng thái, thời điểm mỗi bên ký và mã băm của tệp, không hiện số tiền. Bạn cũng có thể tải tệp hợp đồng lên trang đó để kiểm tệp còn nguyên vẹn.",
        },
      ],
    },
  ],
  related: [
    { href: "/thanh-toan", label: "Thanh toán" },
    { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
  ],
};
