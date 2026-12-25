import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { STORE_ROUTES } from "@/constants";

/** The moments a contract is paid at, and what each payment sets going: as the public page "/thanh-toan" tells it. */
const MOMENTS = [
  { when: "Khi ký hợp đồng", then: "Nhận đủ tiền, chúng tôi xác nhận đơn hàng." },
  { when: "Trước khi giao hàng", then: "Nhận đủ tiền, hàng rời kho." },
  { when: "Sau khi giao hàng", then: "Hạn trả theo số ngày ghi trong hợp đồng." },
] as const;

/** Under the cover for a customer who has signed nothing yet: how they will pay, in place of an empty list. */
export function NoPaymentsYet() {
  return (
    <section aria-labelledby="payments-to-come">
      <h2 id="payments-to-come" className="text-sub font-semibold">
        Hợp đồng được trả theo đợt
      </h2>
      <p className="text-support mt-1 max-w-[42em] text-pretty">
        Mỗi hợp đồng có một, hai hoặc cả ba đợt, cộng lại là tổng giá trị đơn hàng, đã gồm thuế
        GTGT. Quý khách trả bằng chuyển khoản.
      </p>
      <ol className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-3">
        {MOMENTS.map(({ when, then }) => (
          <li key={when} className="border-accent border-t-2 pt-4">
            <p className="text-section font-semibold text-balance">{when}</p>
            <p className="text-support text-ink-secondary mt-1 text-pretty">{then}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href={STORE_ROUTES.account.orders.list} className={cta({ size: "screen" })}>
          Xem đơn hàng
        </Link>
        <Link href="/thanh-toan" className={cta({ size: "screen", look: "outline" })}>
          Cách thanh toán
        </Link>
      </div>
    </section>
  );
}
