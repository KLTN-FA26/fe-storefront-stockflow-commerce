import Link from "next/link";

import { STORE_ROUTES } from "@/constants";

import { OrderLinesCard } from "./order-lines-card";

import type { Order } from "../types";

/** The quote an order came of, as the customer accepted it: every line with its price and its print, then the fees. */
export function OrderQuoteCard({ order }: { order: Order }) {
  return (
    <>
      <OrderLinesCard order={order} />
      {order.sourceQuoteId && order.sourceQuoteNumber ? (
        <p className="text-support">
          <Link
            href={STORE_ROUTES.account.quotes.detail(order.sourceQuoteId)}
            className="font-semibold underline underline-offset-4"
          >
            Mở báo giá {order.sourceQuoteNumber}
          </Link>
        </p>
      ) : null}
    </>
  );
}
