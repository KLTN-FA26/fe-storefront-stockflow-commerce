import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { STORE_ROUTES } from "@/constants";
import { RETURN_NEXT_STEP_LABELS as L } from "@/constants/return-next-step";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { formatDateTime } from "@/lib/format/date";
import { returnStatusMeta, type CustomerReturn } from "@/lib/returns";
export function ReturnDetailHeader({ request }: { request: CustomerReturn }) {
  const meta = returnStatusMeta(request);
  return (
    <div className="border-border-default border-b pb-3.5">
      <Link
        href={STORE_ROUTES.account.returns.list}
        className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
      >
        <ChevronLeft aria-hidden className="mr-1 size-4" />
        {L.back}
      </Link>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-ink-primary text-xl font-bold sm:text-2xl">
          {L.request} <span className="font-mono">{request.rmaNumber}</span>
        </h1>
        <ToneBadge label={meta.label} tone={meta.tone} />
      </div>
      <p className="text-ink-secondary mt-1 text-sm">
        {L.order}{" "}
        <Link
          href={STORE_ROUTES.account.orders.detail(request.orderId)}
          className="text-accent font-mono font-semibold hover:underline"
        >
          {request.orderNumber ?? "—"}
        </Link>{" "}
        · {L.sentAt} {formatDateTime(request.requestedAt)}
      </p>
    </div>
  );
}
