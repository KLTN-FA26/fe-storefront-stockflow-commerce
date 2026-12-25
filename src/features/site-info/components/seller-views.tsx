import { Fragment } from "react";

import { emsOf } from "@/components/storefront/ems";
import { cn } from "@/lib/cn";

import { DataLoading, DataUnavailable } from "@/components/storefront/content/data-state";
import { ContentLink } from "@/components/storefront/content/rich-text";

import { contactRows, legalRows, type InfoRow } from "../selectors";

import type { SellerProfile } from "../types";

/**
 * The seller's blocks as they are drawn, whoever read the profile: the server (`seller-blocks.tsx`) or, where it could
 * not, the browser (`seller-live.tsx`). Not client code: on the server's way none of this is sent to the browser.
 */

interface SellerViewProps {
  /** Missing until it is read, or when it could not be. */
  profile?: SellerProfile | undefined;
  /** The first read has not answered yet. */
  isPending?: boolean;
}

interface RetryProps {
  /** Reads the profile again: only a browser can. */
  onRetry?: (() => void) | undefined;
}

const linkClass =
  "m-link text-accent rounded-[var(--r-sm)] underline decoration-1 underline-offset-[0.2em]";

/** What stands between two commas stays together: "Thành phố Hồ Chí Minh" is one name. */
function Parts({ text }: { text: string }) {
  return text.split(/(?<=,)\s+/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? " " : null}
      <span className="inline-block">{part}</span>
    </Fragment>
  ));
}

function Value({ row }: { row: InfoRow }) {
  return row.href ? (
    <a href={row.href} className={linkClass}>
      {row.value}
    </a>
  ) : (
    <Parts text={row.value} />
  );
}

/**
 * The footer's legal block (SO-DO-TRANG.md §4.3): the telephone large, then the company's name, tax code, seat,
 * representative and other contacts, each only when the back end has it. While it loads the line keeps its place; when
 * it cannot be read it says so.
 */
export function FooterLegalView({ profile, isPending = false }: SellerViewProps) {
  if (!profile?.legalName) {
    return (
      <p className="text-ink-secondary max-w-[22rem]">
        {isPending
          ? "Đang tải thông tin pháp nhân."
          : "Chưa tải được thông tin pháp nhân. Thông tin này cũng được ghi trên báo giá và hợp đồng."}
      </p>
    );
  }
  const contacts = contactRows(profile);
  const phone = contacts.find(({ href }) => href?.startsWith("tel:"));
  const rows = [...legalRows(profile), ...contacts.filter((row) => row !== phone)];
  return (
    <section aria-label="Thông tin doanh nghiệp">
      {phone ? (
        <p className="mb-3">
          <span className="text-ink-secondary block">{phone.label}</span>
          <a
            href={phone.href}
            className="text-section inline-block rounded-[var(--r-sm)] font-semibold tabular-nums"
          >
            <span className="m-underline">{phone.value}</span>
          </a>
        </p>
      ) : null}
      <p className="font-semibold">{profile.legalName}</p>
      <dl className="text-ink-secondary max-w-[26rem]">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="inline">{row.label}: </dt>
            <dd className="text-ink-primary inline">
              <Value row={row} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The seller of a contract: name, tax code, seat, representative; the body of a section that names it. */
export function SellerDetailsView({
  profile,
  isPending = false,
  onRetry,
  className,
}: SellerViewProps & RetryProps & { className?: string | undefined }) {
  if (!profile?.legalName) {
    return isPending ? (
      <DataLoading label="Đang tải thông tin pháp nhân" />
    ) : (
      <DataUnavailable onRetry={onRetry} className={className}>
        Chưa tải được thông tin pháp nhân. Thông tin này cũng được ghi trên báo giá và hợp đồng.
      </DataUnavailable>
    );
  }
  return (
    <div className={cn("text-read text-ink-primary", className)}>
      <p className="font-semibold">{profile.legalName}</p>
      <dl className="mt-3 space-y-2">
        {legalRows(profile).map((row) => (
          <div key={row.label} className="grid grid-cols-[8.5rem_1fr] gap-x-4">
            <dt className="text-ink-secondary text-note leading-7">{row.label}</dt>
            <dd>
              <Parts text={row.value} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Keeps what follows the last comma on one line: a city is not broken in its name. */
const lastTogether = (value: string) =>
  value.replace(/, [^,]+$/, (last) => `, ${last.slice(2).replace(/ /g, "\u00a0")}`);

/** The imprint at the foot of a printed sheet: who printed it, in running lines, each only when the back end has it. */
export function SellerImprintView({
  profile,
  isPending = false,
  onRetry,
}: SellerViewProps & RetryProps) {
  if (!profile?.legalName) return <SellerDetailsView isPending={isPending} onRetry={onRetry} />;
  return (
    <div className="text-read">
      <p className="font-semibold">{profile.legalName}</p>
      <dl>
        {legalRows(profile).map((row) => (
          <div key={row.label}>
            <dt className="text-ink-secondary inline">{row.label}: </dt>
            <dd className="inline">{lastTogether(row.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** What `heading-page` takes from between two letters. */
const TRACKING = 0.015;
/** How wide a number is set, in ems. */
const emsOfNumber = (value: string) => emsOf(value) - TRACKING * value.length;

/**
 * The company's telephone in one line as wide as the column it stands in, and small under it the other channels the back
 * end has. The line keeps its height while the number is read, and where there is none.
 */
export function SellerContactsView({
  profile,
  isPending = false,
  onRetry,
}: SellerViewProps & RetryProps) {
  const rows = contactRows(profile);
  const phone = rows.find(({ href }) => href?.startsWith("tel:"));
  const others = rows.filter((row) => row !== phone);
  return (
    <div className="@container">
      <div className="flex min-h-[14cqw] items-center">
        {phone ? (
          <a
            href={phone.href}
            className="heading-page -ml-[0.04em] rounded-[var(--r-sm)] text-[length:var(--sign)] leading-[1.1] whitespace-nowrap [--sign:min(8.5rem,calc(100cqw/var(--wide)))]"
            style={{ ["--wide" as string]: emsOfNumber(phone.value).toFixed(2) }}
          >
            <span className="sr-only">{phone.label}: </span>
            <span className="m-reink block" data-reink={phone.value}>
              {phone.value}
            </span>
          </a>
        ) : isPending ? (
          <p role="status" className="text-read text-ink-secondary">
            Đang tải số điện thoại.
          </p>
        ) : profile ? (
          <p role="status" className="text-read">
            Hiện chưa có số điện thoại chung.
          </p>
        ) : (
          <DataUnavailable onRetry={onRetry}>Chưa tải được số điện thoại.</DataUnavailable>
        )}
      </div>
      {others.length > 0 ? (
        <dl className="text-support mt-3 flex flex-wrap gap-x-6 gap-y-1">
          {others.map((row) => (
            <div key={row.label}>
              <dt className="text-ink-secondary inline">{row.label}: </dt>
              <dd className="inline font-medium">
                <Value row={row} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/** The telephone inside a sentence; the contact page while it is not known, and where there is none. */
export function SellerPhoneView({ profile }: SellerViewProps) {
  const phone = contactRows(profile).find(({ href }) => href?.startsWith("tel:"));
  return phone ? (
    <a href={phone.href} className={cn(linkClass, "font-semibold whitespace-nowrap")}>
      {phone.value}
    </a>
  ) : (
    <ContentLink href="/lien-he">số điện thoại ở trang Liên hệ</ContentLink>
  );
}

/** Where the company is, in one line; nothing while that is not known. */
export function SellerAddressView({ profile }: SellerViewProps) {
  return profile?.address ? (
    <address className="not-italic">
      Trụ sở: <Parts text={profile.address} />
    </address>
  ) : null;
}
