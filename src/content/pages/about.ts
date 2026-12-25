export const ABOUT = {
  title: "Giới thiệu",
  seoTitle: "Công ty in ly giấy, ly nhựa và túi kraft",
  description:
    "StockFlow in ly và túi cho các quán và chuỗi đồ uống, theo mẫu riêng của từng khách hàng. Thông tin pháp nhân, nơi sản xuất, giao hàng và người phụ trách.",
  updated: "2026-12-24",
  /** What we print, and for whom. */
  summary:
    "StockFlow in ly và túi cho các quán và chuỗi đồ uống, theo mẫu riêng của từng khách hàng, không bán lẻ.",
  sheet: {
    alt: "Tờ in chưa cắt, các thân ly trải phẳng xếp khít nhau",
    inks: "Tờ in ly giấy chưa cắt, hai màu",
    hint: "Mỗi màu có bản in riêng. Bấm vào ô màu để bỏ hoặc in lại.",
    /** What the second ink of a print is called, by the name of its first (cup-print/artwork.ts). */
    second: {
      "Đỏ mận": "Xanh lá",
      "Xanh thông": "Đỏ đô",
      "Đỏ gạch": "Cam đất",
      "Xanh chàm": "Vàng đồng",
      "Xanh rêu": "Vàng cát",
      "Nâu cà phê": "Nâu sữa",
    } as Readonly<Record<string, string>>,
  },
  /** What a customer should know of the company: first where it prints, line by line as large as the column. */
  made: {
    id: "lam-va-giao",
    lines: ["In tại cơ sở sản xuất", "của chúng tôi"],
    detail:
      "Với in offset và flexo, ly giấy được in khi còn là tờ phẳng, rồi cắt và cuốn thành ly. Ly nhựa và ly in lụa được in khi đã thành hình.",
    link: { href: "/phuong-phap-in", label: "Công nghệ in" },
  },
  served: [
    {
      id: "xe-cong-ty",
      text: "Giao bằng xe của công ty",
      detail:
        "Hàng in xong được đóng thùng, nhập kho và giao nguyên thùng theo các đợt ghi trong hợp đồng.",
      link: { href: "/giao-hang", label: "Giao hàng" },
    },
    {
      id: "lam-viec-voi-ai",
      text: "Mỗi khách hàng có một người phụ trách",
      detail:
        "Nhân viên kinh doanh phụ trách lập báo giá, gửi hợp đồng và trả lời khách hàng qua chat.",
      link: null,
    },
  ],
} as const;
