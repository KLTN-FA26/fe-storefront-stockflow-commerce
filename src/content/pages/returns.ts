import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The opening: the deadline to report a fault, counted in days, and what it depends on. */
export const RETURN_OPENING = {
  lead: "Chúng tôi nhận trả hàng khi hàng in sai, hư hỏng hoặc giao sai. Khách hàng gửi yêu cầu kèm ảnh trong thời hạn này.",
  label: "ngày kể từ ngày giao",
  notes: [
    `Tính trọn ngày thứ ${FACTS.returnWindowDays}, giờ Việt Nam. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.`,
    "Quá thời hạn này, khách hàng được coi là đã chấp nhận hàng của đợt giao hàng đó; bảo hành chất lượng in vẫn áp dụng.",
  ],
  action: { href: "/account/returns", label: "Gửi yêu cầu trả hàng" },
} as const;

export interface ReturnFault {
  code: "MISPRINT" | "DAMAGED" | "WRONG_ITEM";
  name: string;
}

export const RETURN_FAULTS = {
  title: "Trường hợp được trả hàng",
  note: "Chúng tôi không nhận trả hàng do khách hàng thay đổi ý định.",
  items: [
    { code: "MISPRINT", name: "In sai" },
    { code: "DAMAGED", name: "Hư hỏng" },
    { code: "WRONG_ITEM", name: "Giao sai" },
  ] as const satisfies readonly ReturnFault[],
  /** Nothing to send back, so not a return: shown apart. */
  shortfall: { name: "Giao thiếu: xử lý riêng", href: "#giao-thieu" },
} as const;

/** The same delivery of 20 cartons twice: short by what the tolerance lets go, and by more. */
export const SHORTFALL = {
  cartons: 20,
  example: (cartons: number, missing: number) => `Ví dụ: giao ${cartons} thùng, thiếu ${missing}`,
  cases: [
    {
      title: "Không vượt mức dung sai",
      over: 0,
      then: "Giảm trừ khỏi hợp đồng",
      text: `Mức dung sai mặc định là ${FACTS.tolerancePercent}% số thùng của lần giao hàng, làm tròn xuống. Nhân viên kinh doanh thực hiện giảm trừ; khách hàng chỉ thanh toán số thùng thực nhận.`,
    },
    {
      title: "Vượt mức dung sai",
      over: 2,
      then: "Giao bù hoặc giảm trừ",
      text: `Hai bên thống nhất giao bù (cùng đợt giao hàng sau hoặc bằng chuyến riêng) hoặc giảm trừ; nhân viên kinh doanh ghi nhận và thực hiện. Quá ${FACTS.shortfallChoiceDays} ngày (mặc định) kể từ ngày giao mà chưa chọn, phần thiếu được giảm trừ.`,
    },
  ],
} as const;

export const RETURNS: ReadingPageContent = {
  title: "Trả hàng và khiếu nại",
  description: `Chúng tôi nhận trả hàng khi hàng in sai, hư hỏng hoặc giao sai; khách hàng gửi yêu cầu kèm ảnh trong ${FACTS.returnWindowDays} ngày kể từ ngày giao. Giao thiếu thùng, bảo hành chất lượng in và kênh khiếu nại.`,
  updated: "2026-12-22",
  summary: [
    "Chúng tôi nhận trả hàng khi hàng in sai, hư hỏng hoặc giao sai, không nhận trả hàng do khách hàng thay đổi ý định.",
  ],
  sections: [
    {
      id: "quy-dinh",
      title: "Thời hạn trả hàng",
      ground: true,
      point: `Khách hàng gửi yêu cầu trong ${FACTS.returnWindowDays} ngày kể từ ngày giao; hàng về kho trong ${FACTS.returnShipDays} ngày sau khi được duyệt.`,
      blocks: [
        {
          kind: "terms",
          spans: [
            {
              from: "Ngày giao",
              days: FACTS.returnWindowDays,
              label: "Gửi yêu cầu kèm ảnh",
              note: `Từ 1 đến ${FACTS.returnPhotosMax} ảnh. Số lượng trả tính theo nguyên thùng.`,
            },
            {
              from: "Yêu cầu được duyệt",
              days: FACTS.returnShipDays,
              label: "Hàng về kho",
              note: "Quá thời hạn này, yêu cầu hết hiệu lực. Chúng tôi nhận lại hàng và hoàn tiền cho phần hàng được chấp nhận. Phương án khắc phục khác thực hiện theo hợp đồng.",
            },
          ],
          end: "Hết hạn nhận hàng",
        },
      ],
    },
    {
      id: "cac-buoc",
      title: "Các bước thực hiện",
      point: "Chúng tôi hoàn tiền sau khi nhận lại hàng đã được duyệt trả.",
      blocks: [
        {
          kind: "handover",
          steps: [
            {
              who: "customer",
              title: "Gửi yêu cầu trả hàng",
              text: "Kèm ảnh, tại mục [Trả hàng](/account/returns) trong tài khoản.",
            },
            {
              who: "company",
              by: "Nhân viên kinh doanh",
              title: "Xem ảnh, duyệt hoặc từ chối",
            },
            {
              who: "customer",
              title: "Gửi trả hàng",
              text: "Khách hàng gửi hàng về kho; bộ phận kho để hàng ở khu vực riêng.",
            },
            {
              who: "company",
              by: "Nhân viên kinh doanh",
              title: "Đề xuất số tiền hoàn",
              text: "Theo từng mặt hàng; một người khác phê duyệt.",
            },
            {
              who: "company",
              by: "Bộ phận kế toán",
              title: "Hoàn tiền",
              text: "Bằng chuyển khoản, hoặc cấn trừ vào khoản thanh toán của đơn hàng khác nếu khách hàng chọn. Xem [Hoàn tiền](/thanh-toan#hoan-tien).",
            },
          ],
        },
      ],
    },
    {
      id: "giao-thieu",
      title: "Giao thiếu thùng",
      point: "Phần thiếu được giảm trừ hoặc giao bù, tùy mức dung sai của hợp đồng.",
      blocks: [
        {
          kind: "p",
          text: "Khi một lần giao hàng thiếu thùng, trang đơn hàng và khung chat hiển thị thẻ “Giao thiếu”.",
        },
        { kind: "figure", name: "shortfall" },
        {
          kind: "p",
          text: "Phần giảm trừ tính theo đơn giá cộng thuế GTGT và được trừ vào các đợt thanh toán. Phần đã thanh toán thừa được hoàn lại, hoặc cấn trừ vào khoản thanh toán của đơn hàng khác. Phương án đã thực hiện không thay đổi được.",
        },
      ],
    },
    {
      id: "bao-hanh",
      title: "Bảo hành chất lượng in",
      figure: `${FACTS.warrantyMonths} tháng`,
      point: "Chúng tôi bảo hành bản in không bong tróc, không lem mực khi sử dụng thông thường.",
      blocks: [
        {
          kind: "p",
          text: `Thời hạn mặc định là ${FACTS.warrantyMonths} tháng kể từ ngày giao hàng, với điều kiện hàng được bảo quản nơi khô ráo, tránh ánh nắng trực tiếp. Bảo hành không áp dụng cho hư hỏng do bảo quản hoặc sử dụng không đúng cách.`,
        },
        {
          kind: "p",
          text: "Hết thời hạn khiếu nại, khách hàng vẫn gửi được yêu cầu bảo hành cho nhân viên kinh doanh qua chat.",
        },
      ],
    },
    {
      id: "giao-khong-thanh",
      title: "Giao hàng không thành công",
      point: "Khi giao hàng không thành công, khách hàng không cần gửi yêu cầu trả hàng.",
      blocks: [
        {
          kind: "p",
          text: "Nhân viên kinh doanh trao đổi với khách hàng rồi ghi nhận phương án. Xem [Giao hàng không thành công](/giao-hang#giao-khong-thanh).",
        },
      ],
    },
    {
      id: "khieu-nai",
      title: "Kênh tiếp nhận khiếu nại",
      point: "Khách hàng gửi khiếu nại cho nhân viên kinh doanh qua chat trong tài khoản.",
      blocks: [
        {
          kind: "figures",
          items: [
            { value: FACTS.chatHours, label: `${FACTS.chatDays}, giờ Việt Nam` },
            {
              value: `${FACTS.chatFirstReplyMinutes} phút`,
              label: "Mục tiêu phản hồi tin nhắn đầu tiên, tính theo giờ làm việc",
            },
            {
              value: `${FACTS.chatResolveWorkingDays} ngày`,
              label: "Mục tiêu giải quyết yêu cầu, tính theo ngày làm việc",
            },
          ],
        },
        {
          kind: "p",
          text: "Khách hàng chưa có tài khoản gửi [yêu cầu mở tài khoản](/mo-tai-khoan), hoặc sử dụng các kênh tại trang [Liên hệ](/lien-he).",
        },
      ],
    },
  ],
  related: [
    { href: "/giao-hang", label: "Giao hàng" },
    { href: "/huy-don", label: "Hủy đơn hàng" },
  ],
};
