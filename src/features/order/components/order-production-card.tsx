import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { GoodsLine } from "@/components/storefront/desk/paper";

import { displayGroup } from "../lifecycle";
import { shownBatches } from "../order-batch-progress";
import { lineProductionState } from "../production-words";
import { useMyOrderProgress } from "../queries";
import { useSampleOfOrder } from "../order-sample";
import { orderLineName } from "../selectors";
import { ApprovedSample } from "./approved-sample";
import { LinePrintText } from "./line-print";
import { LineAmount, LineProduction } from "./line-production";
import { OrderBatchProgressCard, OrderBatchProgressSkeleton } from "./order-batch-progress";

import type { Order, OrderLine } from "../types";

const saidOf = (line: OrderLine | undefined) => [
  line?.designName,
  line?.productName,
  line?.variantName,
  line?.sku,
];

/** Each printed line of an order of several: which it is, how it is printed, how far it has come. */
function PrintedLines({ order, lines }: { order: Order; lines: Order["lines"] }) {
  const group = displayGroup(order);
  return (
    <ul className="border-border-default divide-border-default divide-y border-y">
      {lines.map((line) => (
        <li key={line.lineId} className="py-5">
          <GoodsLine
            size="lg"
            said={saidOf(line)}
            src={line.previewUrl}
            name={orderLineName(line) ?? line.sku}
          >
            <LinePrintText print={line.print} />
            <LineProduction line={line} state={lineProductionState(line, group)} />
          </GoodsLine>
        </li>
      ))}
    </ul>
  );
}

/** What is being made of an order that goes on: the sample approved, the milestones, the printed lines. */
function Running({ order, printed }: { order: Order; printed: Order["lines"] }) {
  const progress = useMyOrderProgress(order.orderId, true);
  const { sample } = useSampleOfOrder(order.orderId);
  const [only, ...others] = printed;
  const alone = only && others.length === 0 ? only : null;
  const photo = sample?.approved?.photo;
  const samples = sample ? (
    <Link
      href={STORE_ROUTES.printSamples.round(sample.round.id)}
      className="text-support inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
    >
      Xem mẫu in của đơn này
    </Link>
  ) : null;
  return (
    <>
      {sample && photo && only ? (
        <ApprovedSample
          roundId={sample.round.id}
          photo={photo}
          said={saidOf(only)}
          on={sample.approved?.on ?? null}
        >
          {alone ? <LineAmount line={alone} /> : null}
          <div className="mt-auto">{samples}</div>
        </ApprovedSample>
      ) : null}
      {progress.isPending ? (
        <OrderBatchProgressSkeleton />
      ) : (
        <OrderBatchProgressCard batches={shownBatches(progress.data)} />
      )}
      {alone ? (
        photo ? null : (
          <LineAmount line={alone} state={lineProductionState(alone, displayGroup(order))} />
        )
      ) : printed.length > 0 ? (
        <PrintedLines order={order} lines={printed} />
      ) : (
        <p className="text-support max-w-[44em] text-pretty">
          Các mặt hàng của đơn này có sẵn, không phải in.
        </p>
      )}
      {photo ? null : samples}
    </>
  );
}

/**
 * The printing of an order: the sample the customer approved, how far each delivery has come (the BE's own stages with
 * their days), then the printed lines where there are several to tell apart. Nothing is asked for once the order was
 * called off.
 */
export function OrderProduction({ order }: { order: Order }) {
  const printed = order.lines.filter(({ production }) => production?.state !== "NOT_REQUIRED");
  return (
    <section aria-labelledby="order-production-heading" className="@container space-y-8">
      {/* The tab right above says it to those who see it. */}
      <h2 id="order-production-heading" className="sr-only">
        Sản xuất
      </h2>
      {displayGroup(order) === "CANCELLED" ? (
        <p className="text-support max-w-[44em] text-pretty">Đơn đã hủy nên không sản xuất.</p>
      ) : (
        <Running order={order} printed={printed} />
      )}
    </section>
  );
}
