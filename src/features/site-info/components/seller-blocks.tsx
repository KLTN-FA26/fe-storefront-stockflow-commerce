"use client";

import { cn } from "@/lib/cn";

import { DataLoading, DataUnavailable } from "@/components/storefront/content";

import { useSellerProfile } from "../queries";
import { contactRows, legalRows, type InfoRow } from "../selectors";

const linkClass =
  "text-accent focus-visible:ring-accent rounded-[var(--r-sm)] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none";

function Value({ row }: { row: InfoRow }) {
  return row.href ? (
    <a href={row.href} className={linkClass}>
      {row.value}
    </a>
  ) : (
    <>{row.value}</>
  );
}

/**
 * The footer's legal block (SO-DO-TRANG.md §4.3): the company's name, tax code, seat, representative and contacts, each
 * row only when the back end has it. While it loads the line keeps its place; when it cannot be read it says so.
 */
export function FooterLegalBlock() {
  const { data, isPending } = useSellerProfile();
  if (!data?.legalName) {
    return (
      <p className="text-ink-tertiary text-xs leading-5">
        {isPending
          ? "Đang tải thông tin pháp nhân."
          : "Chưa tải được thông tin pháp nhân. Thông tin này cũng được ghi trên báo giá và hợp đồng."}
      </p>
    );
  }
  const rows = [...legalRows(data), ...contactRows(data)];
  return (
    <section aria-label="Thông tin doanh nghiệp" className="text-ink-secondary text-xs leading-5">
      <p className="text-ink-primary font-semibold">{data.legalName}</p>
      <dl className="mt-1 flex max-w-[56rem] flex-wrap gap-x-6">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-x-1.5">
            <dt className="text-ink-tertiary">{row.label}:</dt>
            <dd>
              <Value row={row} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The seller of a contract: name, tax code, seat, representative; the body of a section that names it. */
export function SellerDetails({ className }: { className?: string }) {
  const { data, isPending, refetch } = useSellerProfile();
  if (!data?.legalName) {
    return isPending ? (
      <DataLoading label="Đang tải thông tin pháp nhân" />
    ) : (
      <DataUnavailable onRetry={() => void refetch()} className={className}>
        Chưa tải được thông tin pháp nhân. Thông tin này cũng được ghi trên báo giá và hợp đồng.
      </DataUnavailable>
    );
  }
  return (
    <div className={cn("text-read text-ink-primary", className)}>
      <p className="font-semibold">{data.legalName}</p>
      <dl className="mt-3 space-y-2">
        {legalRows(data).map((row) => (
          <div key={row.label} className="grid grid-cols-[8.5rem_1fr] gap-x-4">
            <dt className="text-ink-secondary text-note leading-7">{row.label}</dt>
            <dd className="text-pretty">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The company's phone, e-mail, hotline, Zalo and site: the rows the back end has, or a line saying there is none. */
export function SellerContacts() {
  const { data, isPending, refetch } = useSellerProfile();
  const rows = contactRows(data);
  if (rows.length > 0) {
    return (
      <dl className="text-read text-ink-primary space-y-2">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[8.5rem_1fr] gap-x-4">
            <dt className="text-ink-secondary text-note leading-7">{row.label}</dt>
            <dd className="font-medium tabular-nums">
              <Value row={row} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  if (isPending) return <DataLoading lines={2} label="Đang tải số điện thoại và email" />;
  if (data) {
    return (
      <DataUnavailable>
        Hiện chưa có số điện thoại và email chung. Quý khách vui lòng liên hệ qua một trong hai kênh
        trên.
      </DataUnavailable>
    );
  }
  return (
    <DataUnavailable onRetry={() => void refetch()}>
      Chưa tải được số điện thoại và email của công ty.
    </DataUnavailable>
  );
}
