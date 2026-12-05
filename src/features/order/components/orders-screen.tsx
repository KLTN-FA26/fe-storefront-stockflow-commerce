"use client";

import { useEffect } from "react";
import { parseAsInteger, useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";
import { PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { ListPagination } from "@/components/storefront/list-pagination";
import { OrderCard } from "@/components/storefront/order-card";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { CONTRACT_STATUS, statusMetaOf } from "@/lib/domain/status-map";
import { formatMoney } from "@/lib/format/money";
import { formatDate, formatDayMonth } from "@/lib/format/date";

import { ORDER_DISPLAY_META, displayGroup, orderNextActionHint } from "../lifecycle";
import { ORDER_PAGE_SIZE, useMyOrders } from "../queries";
import { orderItemsSummary } from "../selectors";
import { OrderStatusBadge } from "./order-status-badge";
import {
  NEEDS_CUSTOMER_STATUSES,
  OrderViewTabs,
  OverdueOrders,
  orderViewParser,
} from "./orders-filter";
import {
  NoOrdersNeedYou,
  NoOrdersYet,
  OrderListSkeleton,
  OrderLoadError,
  OrderStaleNotice,
  OrderWaitingNotice,
} from "./order-states";

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: true });

export function OrdersScreen() {
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const [view, setView] = useQueryState("xem", orderViewParser);
  const needsYou = view === "can-xu-ly";
  // Never send page < 0 to the BE, whatever the URL says.
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const { data, isPending, isPaused, isFetching, isPlaceholderData, error, refetch } = useMyOrders({
    page,
    size: ORDER_PAGE_SIZE,
    ...(needsYou ? { statuses: NEEDS_CUSTOMER_STATUSES } : {}),
  });

  // Bring an out-of-range URL page back to a real one (replace, so Back skips the bad URL).
  useEffect(() => {
    if (urlPage !== page) void setPage(page, { history: "replace" });
    else if (data && !isPlaceholderData && page > Math.max(data.totalPages, 1)) {
      void setPage(Math.max(data.totalPages, 1), { history: "replace" });
    }
  }, [urlPage, page, data, isPlaceholderData, setPage]);

  return (
    <>
      <PageHeader titleHidden title="Đơn hàng của tôi" />
      <div className="space-y-4">
        <OrderViewTabs
          view={view}
          countNeedsYou={data !== undefined}
          onChange={(next) => {
            // A new view starts from its first page.
            void setPage(null);
            void setView(next === "tat-ca" ? null : next);
          }}
        />
        {needsYou ? <OverdueOrders /> : null}
        {/* isPending, not isLoading: a paused fetch (offline, hidden tab) has no data and no error
            yet, and must not fall through to the "no orders" empty state. */}
        {isPending ? (
          <>
            {isPaused && <OrderWaitingNotice />}
            <OrderListSkeleton />
          </>
        ) : error && !data ? (
          <div className="space-y-3">
            <OrderLoadError
              title="Không tải được danh sách đơn hàng"
              error={error}
              onRetry={() => void refetch()}
              retrying={isFetching}
            />
            {/* placeholderData only covers a pending page; once page N fails the pagination is
                gone, so offer the way back explicitly. */}
            {page > 1 && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 rounded-[var(--r-md)] px-4"
                onClick={() => void setPage(1)}
              >
                Về trang đầu
              </Button>
            )}
          </div>
        ) : !data || data.totalElements === 0 ? (
          needsYou ? (
            <NoOrdersNeedYou onShowAll={() => void setView(null)} />
          ) : (
            <NoOrdersYet />
          )
        ) : (
          <>
            {error && (
              <OrderStaleNotice
                error={error}
                onRetry={() => void refetch()}
                retrying={isFetching}
              />
            )}
            {/* Full length in the page column: one scrollbar (UI/UX 27/11). */}
            <ul className="space-y-3" aria-busy={isPlaceholderData}>
              {data.items.map((order) => (
                <li key={order.orderId}>
                  <OrderCard
                    href={STORE_ROUTES.account.orders.detail(order.orderId)}
                    orderCode={order.orderNumber}
                    status={ORDER_DISPLAY_META[displayGroup(order)].label}
                    statusBadge={<OrderStatusBadge group={displayGroup(order)} />}
                    itemCount={order.lineCount}
                    total={order.total}
                    currency={order.currency}
                    createdAt={formatDate(order.placedAt)}
                    preview={<p className="tabular-nums">{orderItemsSummary(order)}</p>}
                    hint={orderNextActionHint(order)}
                    facts={
                      order.contractStatus ||
                      order.nextDueDate ||
                      (order.installmentsPaid != null && (order.installmentsTotal ?? 0) > 0) ? (
                        <div className="text-ink-secondary flex items-center gap-2 text-xs tabular-nums">
                          {order.contractStatus ? (
                            <ToneBadge
                              size="sm"
                              {...statusMetaOf(
                                CONTRACT_STATUS,
                                order.contractStatus,
                                "Đang cập nhật",
                              )}
                            />
                          ) : null}
                          {order.installmentsPaid != null && (order.installmentsTotal ?? 0) > 0 ? (
                            <span>
                              Đã trả {order.installmentsPaid}/{order.installmentsTotal} đợt
                            </span>
                          ) : null}
                          {order.nextDueDate ? (
                            <span>
                              Hạn {formatDayMonth(new Date(order.nextDueDate))}
                              {order.nextDueAmount != null
                                ? " · " + formatMoney(order.nextDueAmount, order.currency)
                                : ""}
                            </span>
                          ) : null}
                        </div>
                      ) : null
                    }
                  />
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
      </div>
    </>
  );
}
