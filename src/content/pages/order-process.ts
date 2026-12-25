import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

/** What an order is at one time or another. */
export type OrderThing = "file" | "contract" | "proof" | "cup" | "carton" | "truck";

export interface OrderStep {
  id: string;
  title: string;
  /** The order waits for the customer. */
  yours?: boolean;
  /** What is done, in a sentence. */
  says: Rich;
  /** Until when it has to be done. */
  when?: string;
  /** What comes of it, where the step's name does not say so already. */
  get?: Rich;
}

interface OrderPhase {
  title: string;
  steps: readonly OrderStep[];
}

/** What an order waits for: the matter, while nothing is done and once it is. */
export interface Hold {
  matter: string;
  open: string;
  done: string;
}

interface OrderProcess extends PageText {
  updated: string;
  summary: Rich;
  /** The things shown in the opening, in the order they come about, each with the step it belongs to. */
  things: readonly { thing: OrderThing; label: string; step: string }[];
  phases: readonly OrderPhase[];
  /** Said beside the contract. */
  verify: { id: string; text: Rich };
  holds: {
    id: string;
    /** True while any of them is open; what is done says so itself. */
    title: string;
    /** Once nothing holds the order any more. */
    free: string;
    hint: string;
    items: readonly Hold[];
  };
}

export const ORDER_PROCESS: OrderProcess = {
  title: "Quy trình đặt hàng",
  seoTitle: "Quy trình đặt in ly và túi kraft",
  description:
    "Các bước đặt in ly và túi: mở tài khoản, thiết kế, báo giá, hợp đồng, thanh toán, duyệt mẫu in, sản xuất hàng loạt, giao hàng và hóa đơn.",
  updated: "2026-12-25",
  summary: "Tối đa mười hai bước, từ khi [mở tài khoản](#mo-tai-khoan) đến khi thanh toán xong.",
  things: [
    { thing: "file", label: "Thiết kế", step: "thiet-ke" },
    { thing: "contract", label: "Hợp đồng", step: "hop-dong" },
    { thing: "proof", label: "Mẫu in", step: "mau-in" },
    { thing: "cup", label: "Sản xuất", step: "in-hang-loat" },
    { thing: "carton", label: "Nhập kho", step: "nhap-kho" },
    { thing: "truck", label: "Giao hàng", step: "giao-hang" },
  ],
  phases: [
    {
      title: "Thiết kế và báo giá",
      steps: [
        {
          id: "mo-tai-khoan",
          title: "Mở tài khoản doanh nghiệp",
          yours: true,
          says: "Quý khách gửi [yêu cầu mở tài khoản](/mo-tai-khoan); nhân viên kinh doanh phụ trách liên hệ và mở tài khoản.",
        },
        {
          id: "thiet-ke",
          title: "Thiết kế và gửi duyệt",
          yours: true,
          says: "Quý khách đặt hình lên khuôn in của từng sản phẩm, rồi gửi duyệt. Xem [Hướng dẫn thiết kế](/huong-dan-thiet-ke).",
        },
        {
          id: "bao-gia",
          title: "Yêu cầu và nhận báo giá",
          yours: true,
          says: "Quý khách gửi yêu cầu từ dự án thiết kế. Báo giá ghi số lượng và đơn giá theo thùng, kèm giá tính ra mỗi cái, đã gồm vận chuyển, chưa gồm thuế GTGT.",
          when: `Báo giá có hiệu lực ${FACTS.quoteValidityDays} ngày, trừ khi trên báo giá ghi thời hạn khác.`,
        },
      ],
    },
    {
      title: "Hợp đồng",
      steps: [
        {
          id: "hop-dong",
          title: "Ký hợp đồng",
          yours: true,
          says: `Quý khách ký bằng mã xác thực (OTP) gửi qua email, có hiệu lực ${FACTS.otpMinutes} phút, hoặc tải lên bản đã ký; chúng tôi ký sau.`,
          when: `Hạn ký: mặc định ${FACTS.signDays} ngày kể từ ngày gửi hợp đồng.`,
        },
        {
          id: "tra-khi-ky",
          title: "Thanh toán khi ký hợp đồng (nếu có)",
          yours: true,
          says: "Quý khách chuyển khoản theo số tài khoản ở trang đơn hàng, hoặc quét mã VietQR nếu có.",
          when: `Hạn thanh toán: mặc định ${FACTS.signingInstallmentDays} ngày kể từ ngày ký hợp đồng.`,
          get: "Đơn hàng được xác nhận sau khi khoản này được thanh toán đủ.",
        },
      ],
    },
    {
      title: "Sản xuất và nhập kho",
      steps: [
        {
          id: "mau-in",
          title: "Duyệt mẫu in",
          yours: true,
          says: "Bộ phận sản xuất in mẫu, gửi ảnh và video; Quý khách duyệt từng mặt hàng. Xem [Duyệt mẫu in](/mau-in-thu).",
        },
        {
          id: "in-hang-loat",
          title: "Sản xuất hàng loạt",
          says: "Chúng tôi in tại cơ sở sản xuất của mình rồi đóng thùng.",
        },
        {
          id: "nhap-kho",
          title: "Nhập kho theo thùng",
          says: "Bộ phận kho nhận hàng theo nguyên thùng, mỗi thùng có một mã riêng.",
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
          says: "Khoản này tính theo từng đợt giao hàng hoặc cho cả đơn hàng.",
          get: "Hàng được giao sau khi khoản này được thanh toán đủ; xem [Giao hàng](/giao-hang#dieu-kien).",
        },
        {
          id: "giao-hang",
          title: "Giao hàng nguyên chuyến",
          says: "Hàng được giao bằng xe của công ty, theo lịch của từng đợt giao hàng trong hợp đồng.",
        },
        {
          id: "hoa-don",
          title: "Hóa đơn điện tử",
          says: "Hóa đơn GTGT theo số lượng thực giao, gửi đến email nhận hóa đơn sau mỗi lần giao hàng thành công.",
        },
        {
          id: "tra-sau-giao",
          title: "Thanh toán sau khi giao hàng (nếu được duyệt hạn mức công nợ)",
          yours: true,
          says: "Bộ phận kế toán duyệt [hạn mức công nợ](/thanh-toan#han-muc).",
          when: "Hạn thanh toán ghi trong hợp đồng.",
        },
      ],
    },
  ],
  verify: {
    id: "xac-minh",
    text: "Quý khách quét mã QR trên trang chứng nhận ký điện tử để xem hai bên đã ký lúc nào. Quý khách cũng có thể tải tệp hợp đồng lên để biết tệp có bị sửa sau khi ký không.",
  },
  holds: {
    id: "cham",
    title: "Đơn hàng chờ Quý khách",
    free: "Đơn hàng đi tiếp",
    hint: "Chọn việc Quý khách đã làm xong.",
    items: [
      { matter: "thiết kế bị trả lại", open: "chưa gửi lại", done: "đã gửi lại" },
      { matter: "hợp đồng", open: "chưa ký", done: "đã ký" },
      { matter: "khoản đến hạn", open: "chưa thanh toán", done: "đã thanh toán" },
      { matter: "mẫu in", open: "chưa duyệt", done: "đã duyệt" },
    ],
  },
};
