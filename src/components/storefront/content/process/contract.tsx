import { BRAND } from "@/constants";

import { TypedName } from "./printed-name";

/** The headings of the contract as the system prints them. */
const CLAUSES = [
  "HÀNG HÓA, SỐ LƯỢNG VÀ GIÁ CẢ",
  "CHẤT LƯỢNG, QUY CÁCH VÀ MẪU IN",
  "BAO BÌ, ĐÓNG GÓI",
  "GIAO NHẬN HÀNG HÓA",
  "THANH TOÁN",
  "HÓA ĐƠN",
  "KHIẾU NẠI, ĐỔI TRẢ VÀ BẢO HÀNH",
  "QUYỀN VÀ NGHĨA VỤ CỦA CÁC BÊN",
  "PHẠT VI PHẠM VÀ BỒI THƯỜNG THIỆT HẠI",
  "BẤT KHẢ KHÁNG",
  "GIẢI QUYẾT TRANH CHẤP",
  "HIỆU LỰC HỢP ĐỒNG",
] as const;

/** Both sides sign by a code, not by hand: a stamp each, under who signs. */
const STAMPS = [
  { x: 60, side: "ĐẠI DIỆN BÊN A", stamp: "ĐÃ KÝ", tick: 45 },
  { x: 150, side: "ĐẠI DIỆN BÊN B", stamp: "ĐÃ KÝ BẰNG OTP", tick: 120 },
] as const;

/**
 * The contract as it is printed, on the paper the cups are made of: its measures are millimetres of an A4 page. A
 * picture for the eye; what it says is told beside it.
 */
export function Contract() {
  return (
    <div
      aria-hidden="true"
      className="bg-stock-white relative bg-[url(/print/stock-white.webp)] bg-[length:62%] select-none"
    >
      <svg
        viewBox="0 0 210 297"
        fill="var(--stock-ink)"
        className="block h-auto w-full"
        style={{ fontFamily: "'Times New Roman', Times, serif" }}
      >
        <g textAnchor="middle" fontWeight="700">
          <text x="105" y="21" fontSize="5.4">
            CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
          </text>
          <text x="105" y="29" fontSize="5.6">
            Độc lập - Tự do - Hạnh phúc
          </text>
          <text x="105" y="50" fontSize="9">
            HỢP ĐỒNG MUA BÁN HÀNG HÓA
          </text>
        </g>
        <path d="M78 32.5H132" stroke="var(--stock-ink)" strokeWidth="0.4" />
        <g fontSize="6.2">
          <text x="22" y="67">
            <tspan fontWeight="700">BÊN BÁN (BÊN A):</tspan> {BRAND.shortName}
          </text>
          <text x="22" y="77">
            <tspan fontWeight="700">BÊN MUA (BÊN B):</tspan> <TypedName sample="Quý khách" />
          </text>
          {CLAUSES.map((clause, index) => (
            <text key={clause} x="22" y={92 + index * 11} fontWeight="700">
              ĐIỀU {index + 1}. {clause}
            </text>
          ))}
        </g>
        {STAMPS.map(({ x, side, stamp, tick }) => (
          <g key={side} textAnchor="middle" fontWeight="700">
            <text x={x} y="235" fontSize="6">
              {side}
            </text>
            <rect
              x={x - 36}
              y="243"
              width="72"
              height="24"
              rx="2.4"
              fill="none"
              stroke="var(--print-moss)"
              strokeWidth="0.9"
            />
            <text x={x + 4} y="257" fontSize="5.7" fill="var(--print-moss)">
              {stamp}
            </text>
            <path
              d={`M${tick} 255l2.2 2.4l4.2-5`}
              fill="none"
              stroke="var(--print-moss)"
              strokeWidth="1.2"
            />
          </g>
        ))}
        <text x="22" y="284" fontSize="5">
          Hợp đồng mẫu
        </text>
      </svg>
    </div>
  );
}
