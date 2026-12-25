import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { FirstOne } from "@/components/storefront/desk/first-one";
import { SITE_PAGES } from "@/constants/site-pages";
import { FACTS } from "@/content/facts";
import { RETURN_WINDOW_DAYS } from "@/lib/domain/return-window";

/** The steps a return shows once there is one (`returnWay`), each with what it takes. */
const WAY_AHEAD = [
  { label: "Gửi yêu cầu", text: `Kèm từ 1 đến ${FACTS.returnPhotosMax} ảnh chụp lỗi.` },
  { label: "Duyệt", text: "Chúng tôi xem ảnh, duyệt hoặc từ chối yêu cầu." },
  {
    label: "Kho nhận hàng",
    text: `Quý khách gửi hàng về trong ${FACTS.returnShipDays} ngày sau khi được duyệt.`,
  },
  {
    label: "Hoàn tiền",
    text: "Trừ vào đợt thanh toán còn nợ trước, phần còn lại chuyển khoản.",
  },
];

/** Nothing was ever returned: when it can be, from where, and how it goes. */
export function NoReturnsYet() {
  return (
    <div className="space-y-10 pt-3">
      <FirstOne
        title="Quý khách chưa có yêu cầu trả hàng nào"
        // Goods, and between them the carton they would go back in.
        goods={["Ly giấy kraft", "Thùng hàng", "Ly nhựa trong"]}
        action={
          <>
            <Link href={STORE_ROUTES.account.orders.list} className={cta()}>
              Xem đơn hàng
            </Link>
            <Link href={SITE_PAGES.returns.href} className={cta({ look: "outline" })}>
              Quy định trả hàng
            </Link>
          </>
        }
      >
        Hàng bị in sai, hư hỏng hoặc giao sai, Quý khách gửi yêu cầu từ trang của đơn hàng trong{" "}
        {RETURN_WINDOW_DAYS} ngày kể từ ngày giao.
      </FirstOne>
      <ol
        aria-label="Các bước trả hàng"
        className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4"
      >
        {WAY_AHEAD.map(({ label, text }, index) => (
          <li key={label} className="border-border-strong border-t pt-4">
            <h3 className="text-support font-semibold">
              {index + 1}. {label}
            </h3>
            <p className="text-note text-ink-secondary mt-1 max-w-[22em] text-pretty">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
