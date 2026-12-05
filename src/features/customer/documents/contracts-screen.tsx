"use client";
import Link from "next/link";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";
import { PageHeader } from "@/components/shared";
import { SurfaceCard } from "@/components/storefront/layout";
import { FilterPill } from "@/components/storefront/filter-pill";
import { ListPagination } from "@/components/storefront/list-pagination";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { formatDate, formatDayMonth } from "@/lib/format/date";
import { CONTRACT_INDEX_STATUS, statusMetaOf } from "@/lib/domain/status-map";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { formatMoney } from "@/lib/format/money";
import { useMyContracts } from "./contracts";

export function ContractsScreen() {
  const [status, setStatus] = useQueryState("status", parseAsString.withDefault(""));
  const [search, setSearch] = useQueryState("search", parseAsString.withDefault(""));
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const query = useMyContracts(
    {
      page: Math.max(0, page - 1),
      size: 20,
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
    },
    useSignedIn() === true,
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Hợp đồng" titleHidden />
      <Input
        aria-label="Tìm hợp đồng"
        placeholder="Tìm hợp đồng"
        value={search}
        onChange={(event) => {
          void setSearch(event.target.value || null);
          void setPage(null);
        }}
      />
      <div role="group" aria-label="Lọc hợp đồng" className="flex flex-wrap gap-2">
        <FilterPill
          active={!status}
          aria-pressed={!status}
          onClick={() => {
            void setStatus(null);
            void setPage(null);
          }}
        >
          Tất cả
        </FilterPill>
        {Object.entries(CONTRACT_INDEX_STATUS)
          .filter(([key]) => key !== "UNKNOWN" && key !== "DRAFT")
          .map(([key, meta]) => (
            <FilterPill
              key={key}
              active={status === key}
              aria-pressed={status === key}
              onClick={() => {
                void setStatus(key);
                void setPage(null);
              }}
            >
              {meta.label}
            </FilterPill>
          ))}
      </div>
      {query.isPending ? (
        <p role="status">Đang tải…</p>
      ) : query.isError ? (
        <div role="alert">
          Không tải được{" "}
          <Button variant="outline" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : (
        <>
          {!query.data.items.length ? (
            <p>Chưa có hợp đồng</p>
          ) : (
            <ul className="space-y-3" aria-label="Hợp đồng của tôi">
              {query.data.items.map((row) => (
                <li key={row.id}>
                  <SurfaceCard className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_9rem_11rem]">
                    <div className="min-w-0 space-y-2">
                      <Link
                        className="text-accent font-mono font-semibold hover:underline"
                        href={`${STORE_ROUTES.account.orders.detail(row.orderId)}?tab=contract`}
                      >
                        {row.contractNumber}
                      </Link>
                      <p>
                        <Link
                          className="text-accent text-sm hover:underline"
                          href={STORE_ROUTES.account.orders.detail(row.orderId)}
                        >
                          Đơn {row.orderNumber}
                        </Link>
                      </p>
                    </div>
                    <span className="text-ink-secondary text-sm tabular-nums">
                      {(row.signedAt ?? row.sentAt)
                        ? formatDate((row.signedAt ?? row.sentAt) as string)
                        : "—"}
                    </span>
                    <span className="font-semibold tabular-nums sm:text-right">
                      {formatMoney(row.totalValue)}
                    </span>
                    <div className="text-sm tabular-nums">
                      {row.installmentsPaid != null && (row.installmentsTotal ?? 0) > 0 ? (
                        <>
                          <p className="text-ink-primary">
                            Đã trả {row.installmentsPaid}/{row.installmentsTotal} đợt
                          </p>
                          {row.nextDueDate ? (
                            <p className="text-ink-tertiary text-xs">
                              Hạn {formatDayMonth(new Date(row.nextDueDate))}
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <p className="text-ink-tertiary">—</p>
                      )}
                    </div>
                    <span className="sm:justify-self-end">
                      <ToneBadge
                        {...statusMetaOf(CONTRACT_INDEX_STATUS, row.status, "Đang cập nhật")}
                      />
                    </span>
                  </SurfaceCard>
                </li>
              ))}
            </ul>
          )}
          <ListPagination
            label="Phân trang hợp đồng"
            page={query.data.page + 1}
            totalPages={query.data.totalPages}
            hasPrevious={query.data.hasPrevious}
            hasNext={query.data.hasNext}
            busy={query.isFetching}
            onPageChange={(next) => void setPage(next)}
          />
        </>
      )}
    </div>
  );
}
