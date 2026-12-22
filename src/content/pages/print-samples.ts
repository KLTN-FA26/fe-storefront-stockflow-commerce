import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The opening: the free rounds of a contract as sheets, each with the answer it got. */
export const SAMPLE_ROUNDS = {
  free: `${FACTS.freeSampleRounds} lần in mẫu miễn phí cho mỗi mặt hàng`,
  lead: "Mức mặc định, được ghi trong hợp đồng. Khách hàng duyệt mẫu in qua ảnh và video trước khi sản xuất hàng loạt.",
  sheets: [
    {
      round: "Lần 1",
      answer: "In lại, đổi màu",
      alt: "Tờ mẫu in lần 1: nền xanh thông, chữ StockFlow",
    },
    { round: "Lần 2", answer: "Đã duyệt", alt: "Tờ mẫu in lần 2: nền đỏ, chữ StockFlow" },
  ],
} as const;

export const PRINT_SAMPLES: ReadingPageContent = {
  title: "Duyệt mẫu in",
  description:
    "Trước khi sản xuất hàng loạt, bộ phận sản xuất in mẫu và gửi ảnh, video để khách hàng duyệt trong tài khoản. Số lần in mẫu miễn phí, cách duyệt và thông báo nhắc.",
  updated: "2026-12-22",
  summary: [
    `Khách hàng duyệt mẫu in qua ảnh và video trước khi sản xuất hàng loạt. Hợp đồng mặc định có ${FACTS.freeSampleRounds} lần in mẫu miễn phí cho mỗi mặt hàng.`,
  ],
  sections: [
    {
      id: "cac-buoc",
      title: "Các bước thực hiện",
      point: "Sản xuất hàng loạt được thực hiện sau khi khách hàng duyệt mẫu in của mọi mặt hàng.",
      blocks: [
        {
          kind: "handover",
          steps: [
            {
              who: "company",
              by: "Bộ phận sản xuất",
              title: "In mẫu",
              text: "Ảnh và video được tải lên theo từng mặt hàng. Nếu gửi mẫu thật, hệ thống ghi ngày gửi.",
            },
            {
              who: "customer",
              title: "Duyệt hoặc yêu cầu in lại",
              text: "Trả lời từng mặt hàng, hoặc một lần cho tất cả. Yêu cầu in lại kèm ghi chú, tối đa 500 ký tự.",
            },
            {
              who: "company",
              by: "Bộ phận sản xuất",
              title: "In lại khi có yêu cầu",
              text: "Khách hàng duyệt lại mẫu in mới của mặt hàng đó.",
              optional: true,
            },
            {
              who: "company",
              by: "Bộ phận sản xuất",
              title: "Sản xuất hàng loạt",
            },
          ],
        },
        {
          kind: "p",
          text: "Bước in mẫu có thể được bỏ qua khi in lại mẫu đã sản xuất.",
        },
        {
          kind: "p",
          text: "Khách hàng xem và trả lời tại mục [Mẫu in](/my-designs/print-samples) trong tài khoản (cần đăng nhập).",
        },
      ],
    },
    {
      id: "mien-phi",
      title: "Số lần in mẫu miễn phí",
      ground: true,
      point: "Lần in lại do chúng tôi in sai không tính vào số lần in mẫu miễn phí.",
      blocks: [
        {
          kind: "choices",
          items: [
            {
              title: "In lại do chúng tôi in sai",
              figure: "Không tính",
            },
            {
              title: "In lại do khách hàng đổi màu, vị trí hoặc chi tiết",
              figure: "Có tính",
            },
          ],
        },
        {
          kind: "p",
          text: `Mức mặc định là ${FACTS.freeSampleRounds} lần cho mỗi mặt hàng. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.`,
        },
        {
          kind: "p",
          text: "Khi hết số lần miễn phí, hai bên thỏa thuận chi phí trước khi in mẫu tiếp theo do khách hàng thay đổi thiết kế.",
        },
      ],
    },
    {
      id: "nhac",
      title: "Nhắc trả lời",
      point: `Khi mẫu in chờ trả lời quá ${FACTS.sampleReminderDays} ngày, hệ thống gửi thông báo nhắc khách hàng.`,
      blocks: [
        {
          kind: "p",
          text: "Thông báo được gửi trong tài khoản và qua email, không quá một lần mỗi ngày cho mỗi lần in mẫu.",
        },
      ],
    },
    {
      id: "sau-khi-duyet",
      title: "Sau khi duyệt",
      point: "Mẫu in đã duyệt là căn cứ nghiệm thu chất lượng hàng hóa.",
      blocks: [
        {
          kind: "p",
          text: "Sau khi bắt đầu sản xuất hàng loạt, việc hủy đơn hàng cần có sự đồng ý của chúng tôi và có thể phát sinh phí. Xem [Hủy đơn hàng](/huy-don).",
        },
      ],
    },
  ],
  related: [
    { href: "/huong-dan-thiet-ke", label: "Hướng dẫn thiết kế" },
    { href: "/huy-don", label: "Hủy đơn hàng" },
  ],
};
