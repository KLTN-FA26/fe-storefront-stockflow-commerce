"use client";

import { cn } from "@/lib/cn";

import { ContentSection } from "@/components/storefront/content";

import { useSellerProfile } from "../queries";
import { contactRows, legalRows, type InfoRow } from "../selectors";

const linkClass =
  "hover:text-accent focus-visible:ring-accent rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none";

function Value({ row }: { row: InfoRow }) {
  return row.href ? (
    <a href={row.href} className={linkClass}>
      {row.value}
    </a>
  ) : (
    <>{row.value}</>
  );
}

function Rows({ rows, className }: { rows: readonly InfoRow[]; className?: string | undefined }) {
  return (
    <dl className={cn("space-y-1", className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex flex-wrap gap-x-2">
          <dt className="text-ink-tertiary">{row.label}:</dt>
          <dd>
            <Value row={row} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The footer's legal block (SO-DO-TRANG.md §4.3): the company's name, tax code, seat, representative and contacts, each
 * row only when the back end has it; nothing at all until it names the company, and nothing when the call fails.
 */
export function FooterLegalBlock() {
  const { data } = useSellerProfile();
  if (!data?.legalName) return null;
  const rows = [...legalRows(data), ...contactRows(data)];
  return (
    <section aria-label="Thông tin doanh nghiệp" className="text-ink-secondary space-y-1 text-xs">
      <p className="text-ink-primary font-semibold">{data.legalName}</p>
      <Rows rows={rows} className="grid gap-x-8 gap-y-1 sm:grid-cols-2 sm:space-y-0" />
    </section>
  );
}

/** The seller block of a reading page ("Pháp nhân"), with its own heading; nothing while the data is missing. */
export function SellerSection({ id, title }: { id: string; title: string }) {
  const { data } = useSellerProfile();
  if (!data?.legalName) return null;
  return (
    <ContentSection id={id} title={title}>
      <div className="text-read text-ink-primary space-y-2">
        <p className="font-semibold">{data.legalName}</p>
        <Rows rows={legalRows(data)} />
      </div>
    </ContentSection>
  );
}

/** The company's phone, e-mail, hotline, Zalo under a heading: the rows the back end has, or nothing at all. */
export function SellerContactRows({
  title,
  headingClassName,
  className,
}: {
  title: string;
  headingClassName?: string | undefined;
  className?: string | undefined;
}) {
  const { data } = useSellerProfile();
  const rows = contactRows(data);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="kenh-khac" className="space-y-4">
      <h2 id="kenh-khac" className={headingClassName}>
        {title}
      </h2>
      <Rows rows={rows} className={className} />
    </section>
  );
}

/** The legal rows without a heading, for the contact page's side column. */
export function SellerLegalCard({ className }: { className?: string }) {
  const { data } = useSellerProfile();
  if (!data?.legalName) return null;
  return (
    <div className={className}>
      <p className="text-ink-primary font-semibold">{data.legalName}</p>
      <Rows rows={legalRows(data)} className="mt-2" />
    </div>
  );
}
