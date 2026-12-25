"use client";

import { parseAsInteger, useQueryState } from "nuqs";
import { useEffect } from "react";

import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { ListPagination } from "@/components/storefront/list-pagination";
import { Button } from "@/components/ui/button";

import { ORDER_PAGE_SIZE, useMyOrders } from "../queries";
import { OrderRow } from "./order-row";
import {
  NoOrdersInView,
  NoOrdersYet,
  OrderLoadError,
  OrderStaleNotice,
  OrderWaitingNotice,
} from "./order-states";
import { OrderViewTabs, orderViewParser, viewStatuses } from "./orders-filter";

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: true });

/** Every order of the customer, one line each. */
export function OrdersScreen() {
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const [view, setView] = useQueryState("xem", orderViewParser);
  // Never send page < 0 to the BE, whatever the URL says.
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const statuses = viewStatuses(view);
  const { data, isPending, isPaused, isFetching, isPlaceholderData, error, refetch } = useMyOrders({
    page,
    size: ORDER_PAGE_SIZE,
    ...(statuses ? { statuses } : {}),
  });

  // Bring an out-of-range URL page back to a real one (replace, so Back skips the bad URL).
  useEffect(() => {
    if (urlPage !== page) void setPage(page, { history: "replace" });
    else if (data && !isPlaceholderData && page > Math.max(data.totalPages, 1)) {
      void setPage(Math.max(data.totalPages, 1), { history: "replace" });
    }
  }, [urlPage, page, data, isPlaceholderData, setPage]);

  const none = view === "tat-ca" && data?.totalElements === 0;
  return (
    <section aria-labelledby="orders-list" className="space-y-4">
      <h2 id="orders-list" className="sr-only">
        Danh sách đơn hàng
      </h2>
      {none ? null : (
        <OrderViewTabs
          view={view}
          onChange={(next) => {
            // A new view starts from its first page.
            void setPage(null);
            void setView(next === "tat-ca" ? null : next);
          }}
        />
      )}
      {/* isPending, not isLoading: a paused fetch (offline, hidden tab) has no data and no error yet, and must not fall
          through to the "no orders" empty state. */}
      {isPending ? (
        <>
          {isPaused && <OrderWaitingNotice />}
          <DealRowsSkeleton label="Đang tải danh sách đơn hàng" />
        </>
      ) : error && !data ? (
        <div className="space-y-3">
          <OrderLoadError
            title="Chưa tải được danh sách đơn hàng"
            error={error}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
          {/* placeholderData only covers a pending page; once page N fails the pagination is gone, so offer the way back
              explicitly. */}
          {page > 1 && (
            <Button type="button" variant="ghost" onClick={() => void setPage(1)}>
              Về trang đầu
            </Button>
          )}
        </div>
      ) : !data || data.totalElements === 0 ? (
        none ? (
          <NoOrdersYet />
        ) : (
          <NoOrdersInView onShowAll={() => void setView(null)} />
        )
      ) : (
        <>
          {error && (
            <OrderStaleNotice error={error} onRetry={() => void refetch()} retrying={isFetching} />
          )}
          <ul className="border-border-default border-t" aria-busy={isPlaceholderData}>
            {data.items.map((order) => (
              <li key={order.orderId}>
                <OrderRow order={order} />
              </li>
            ))}
          </ul>
          <ListPagination
            label="Phân trang đơn hàng"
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
  );
}
