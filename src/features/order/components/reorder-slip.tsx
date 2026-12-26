import { Check } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { formatNumber } from "@/lib/format/number";

import { MAX_REQUEST_LINES } from "../reorder-draft";
import { SlipGoodsList, type SlipGoods } from "./slip-goods";

import type { ReactNode } from "react";

/**
 * What one project asks for this time, on a slip beside its goods, with the button that opens the request. `data-desk`
 * goes with the white paper: the primitives' button takes the paper's inks from there, in both themes.
 */
export function ReorderSlip({
  projectId,
  goods,
  cartons,
  sent,
  children,
}: {
  projectId: string;
  /** What goes on the request. */
  goods: readonly SlipGoods[];
  cartons: number;
  sent: boolean;
  /** The way to send it. */
  children: ReactNode;
}) {
  const id = `reorder-slip-${projectId}`;
  return (
    <section
      aria-labelledby={id}
      data-sheet=""
      data-desk=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h3 id={id} className="text-sub font-semibold">
        Yêu cầu báo giá
      </h3>
      {goods.length > 0 ? (
        <>
          <SlipGoodsList goods={goods} className="mt-3" />
          <dl className="text-support border-border-default flex justify-between border-t pt-3 font-semibold tabular-nums">
            <dt>Lần này</dt>
            <dd>{formatNumber(cartons)} thùng</dd>
          </dl>
          {goods.length === MAX_REQUEST_LINES ? (
            <p className="text-note text-ink-secondary mt-2 text-pretty">
              Mỗi yêu cầu nhận tối đa {MAX_REQUEST_LINES} mặt hàng.
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-note text-ink-secondary border-border-default mt-3 border-t pt-3">
          Chưa có mặt hàng nào.
        </p>
      )}
      {sent ? (
        <div className="mt-5">
          <p className="text-support flex items-center gap-2 font-semibold">
            <Check aria-hidden="true" className="text-positive-ink size-5 shrink-0" />
            Đã gửi
          </p>
          <p className="text-note text-ink-secondary mt-1 text-pretty">
            Nhân viên kinh doanh trả lời trong phần chat của dự án.
          </p>
          <div className="mt-4 grid gap-2">
            <Link
              href={STORE_ROUTES.account.quotes.ofProject(projectId)}
              className={cta({ look: "outline" })}
            >
              Xem yêu cầu báo giá
            </Link>
            <Link
              href={STORE_ROUTES.chat.about("DESIGN_PROJECT", projectId)}
              className={cta({ look: "outline" })}
            >
              Mở chat của dự án
            </Link>
          </div>
        </div>
      ) : goods.length > 0 ? (
        <div className="mt-5 grid gap-2">{children}</div>
      ) : null}
    </section>
  );
}
