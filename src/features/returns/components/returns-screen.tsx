"use client";

import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect } from "react";

import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { FilterPill } from "@/components/storefront/filter-pill";
import { ListPagination } from "@/components/storefront/list-pagination";
import { useMyReturns } from "@/lib/returns";

import { NoReturnsYet } from "./no-returns-yet";
import { ReturnRowItem } from "./return-row";
import { NoReturnsInView, ReturnLoadError } from "./return-states";

const PAGE_SIZE = 10;
/** Each view with the `status` values it asks the BE for. */
const TABS = {
  all: { label: "Tất cả", statuses: undefined },
  open: {
    label: "Đang xử lý",
    statuses: ["REQUESTED", "AWAITING_RETURN", "RECEIVED", "SETTLEMENT_PENDING"] as const,
  },
  closed: { label: "Đã đóng", statuses: ["RESOLVED", "REJECTED", "CANCELLED", "EXPIRED"] as const },
} as const;
type Tab = keyof typeof TABS;
const TAB_KEYS = Object.keys(TABS) as Tab[];

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: true });
const tabParser = parseAsStringLiteral(TAB_KEYS).withDefault("all");

/** How many returns wait for the customer's own part, sending the goods back; said on the cover while there are any. */
function AwaitedGoods() {
  const { data } = useMyReturns({ page: 1, size: 1, status: ["AWAITING_RETURN"] });
  const waiting = data?.totalElements ?? 0;
  return waiting > 0 ? (
    <p className="text-lead">Có {waiting} yêu cầu đang chờ Quý khách gửi hàng về kho.</p>
  ) : null;
}

/** Every return of the customer, one line each. */
export function ReturnsScreen() {
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const [tab, setTab] = useQueryState("tab", tabParser);
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const statuses = TABS[tab].statuses;
  const { data, isPending, isFetching, isPlaceholderData, error, refetch } = useMyReturns({
    page,
    size: PAGE_SIZE,
    ...(statuses ? { status: statuses } : {}),
  });
  const show = (next: Tab) => void Promise.all([setTab(next), setPage(1)]);
  const none = data?.totalElements === 0;

  useEffect(() => {
    if (urlPage !== page) void setPage(page, { history: "replace" });
  }, [urlPage, page, setPage]);

  return (
    <OrderListFrame title="Trả hàng" head={<AwaitedGoods />}>
      {none && tab === "all" ? (
        <NoReturnsYet />
      ) : (
        <section aria-labelledby="returns-list" className="space-y-4">
          <h2 id="returns-list" className="sr-only">
            Danh sách yêu cầu trả hàng
          </h2>
          <div role="group" aria-label="Lọc yêu cầu trả hàng" className="flex flex-wrap gap-2">
            {TAB_KEYS.map((key) => (
              <FilterPill
                key={key}
                active={tab === key}
                aria-pressed={tab === key}
                onClick={() => show(key)}
              >
                {TABS[key].label}
              </FilterPill>
            ))}
          </div>
          {isPending ? (
            <DealRowsSkeleton label="Đang tải yêu cầu trả hàng" />
          ) : !data ? (
            <ReturnLoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />
          ) : none ? (
            <NoReturnsInView onShowAll={() => show("all")} />
          ) : (
            <>
              <ul className="border-border-default border-t" aria-busy={isPlaceholderData}>
                {data.items.map((row) => (
                  <li key={row.id}>
                    <ReturnRowItem row={row} />
                  </li>
                ))}
              </ul>
              <ListPagination
                label="Phân trang yêu cầu trả hàng"
                page={data.page}
                totalPages={data.totalPages}
                hasPrevious={data.hasPrevious}
                hasNext={data.hasNext}
                busy={isPlaceholderData}
                onPageChange={(next) => void setPage(next)}
              />
            </>
          )}
        </section>
      )}
    </OrderListFrame>
  );
}
