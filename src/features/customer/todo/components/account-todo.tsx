"use client";

import Link from "next/link";
import {
  ChevronRight,
  FileSignature,
  FileText,
  Landmark,
  PackageOpen,
  PenLine,
  RotateCw,
  Stamp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { Skeleton } from "@/components/shared";
import { SurfaceCard } from "@/components/storefront/layout";
import { Button } from "@/components/ui/button";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { daysUntil, formatNumber } from "@/lib/format";

import type { TodoCount, TodoWait } from "../api";
import {
  useContractsToSign,
  useInstallmentsToPay,
  usePrintSamplesWaiting,
  useQuotesToAnswer,
  useReturnedDesigns,
  useReturnsToSend,
} from "../queries";

/** BE GET /installments/me (scope OWN); the same code the installment list checks. */
const INSTALLMENTS_READ = "payment-installments:READ";
/** HOP-DONG-API-B §B3: the codes each of the three lists is read with. */
const DESIGNS_READ = "design-designs:READ";
const SAMPLES_READ = "production-samples:READ";
const RETURNS_READ = "sales-rmas:READ";

type TodoRow = { key: string; icon: LucideIcon; text: string; wait?: string; href: string };

/** "chờ 3 ngày", "từ hôm nay": how long the oldest item has waited, in Vietnam calendar days. */
export function waitedText(iso: string | null, now: Date = new Date()): string | undefined {
  if (!iso) return undefined;
  const days = -daysUntil(iso, now);
  if (days < 0) return undefined;
  return days === 0 ? "từ hôm nay" : `chờ ${formatNumber(days)} ngày`;
}

const waitRow =
  (key: string, icon: LucideIcon, label: string, href: (onlyId: string | null) => string) =>
  ({ total, oldestAt, onlyId }: TodoWait): TodoRow | null => {
    if (total === 0) return null;
    const wait = waitedText(oldestAt);
    return {
      key,
      icon,
      text: `${formatNumber(total)} ${label}`,
      ...(wait ? { wait } : {}),
      href: href(onlyId),
    };
  };

const designRow = waitRow("designs", PenLine, "thiết kế bị trả về cần sửa", (id) =>
  id ? STORE_ROUTES.design.detail(id) : STORE_ROUTES.design.projects,
);
const sampleRow = waitRow("samples", Stamp, "mẫu in chờ bạn duyệt", (id) =>
  id ? STORE_ROUTES.printSamples.round(id) : STORE_ROUTES.printSamples.list,
);
const returnRow = waitRow("returns", PackageOpen, "đơn trả hàng chờ bạn gửi hàng về", (id) =>
  id ? STORE_ROUTES.account.returns.detail(id) : STORE_ROUTES.account.returns.list,
);

/** One document opens itself; several open their list (the quotes list filtered to SENT). */
const quoteRow = ({ total, first }: TodoCount): TodoRow | null =>
  total === 0
    ? null
    : {
        key: "quotes",
        icon: FileText,
        text: `${formatNumber(total)} báo giá chờ bạn phản hồi`,
        href:
          total === 1 && first[0]
            ? STORE_ROUTES.account.quotes.detail(first[0].id)
            : `${STORE_ROUTES.account.quotes.list}?status=SENT`,
      };

const contractRow = ({ total, first }: TodoCount): TodoRow | null =>
  total === 0
    ? null
    : {
        key: "contracts",
        icon: FileSignature,
        text: `${formatNumber(total)} hợp đồng chờ bạn ký`,
        href:
          total === 1 && first[0]
            ? STORE_ROUTES.account.orders.detail(first[0].id)
            : STORE_ROUTES.account.orders.list,
      };

const installmentRow = ({ due, overdue }: { due: number; overdue: number }): TodoRow | null =>
  due === 0
    ? null
    : {
        key: "installments",
        icon: Landmark,
        text: `${formatNumber(due)} khoản thanh toán đến hạn${overdue > 0 ? `, ${formatNumber(overdue)} quá hạn` : ""}`,
        href: STORE_ROUTES.account.payments,
      };

/**
 * "Việc cần làm" on the account home (SF-UX-39, HOP-DONG-API-B §B3): what waits for the customer now, each a link to
 * where it is done — quotes to answer, contracts to sign, installments due or overdue, designs sent back, sample
 * rounds to answer, returned goods to send. Each source is read only with its permission (the BE re-checks); nothing
 * shows until the permissions are known.
 */
export function AccountTodo() {
  const signedIn = useSignedIn() === true;
  const permissions = useMyPermissions();
  const known = signedIn && !permissions.isPending;
  const canQuotes = useHasPermission(PERM.quotesRead) && known;
  const canOrders = useHasPermission(PERM.ordersRead) && known;
  const canInstallments = useHasPermission(INSTALLMENTS_READ) && known;
  const canDesigns = useHasPermission(DESIGNS_READ) && known;
  const canSamples = useHasPermission(SAMPLES_READ) && known;
  const canReturns = useHasPermission(RETURNS_READ) && known;
  const quotes = useQuotesToAnswer(canQuotes);
  const contracts = useContractsToSign(canOrders);
  const installments = useInstallmentsToPay(canInstallments);
  const designs = useReturnedDesigns(canDesigns);
  const samples = usePrintSamplesWaiting(canSamples);
  const returns = useReturnsToSend(canReturns);

  const sources = [
    { on: canQuotes, query: quotes },
    { on: canOrders, query: contracts },
    { on: canInstallments, query: installments },
    { on: canDesigns, query: designs },
    { on: canSamples, query: samples },
    { on: canReturns, query: returns },
  ].filter((source) => source.on);
  if (!known || sources.length === 0) return null;

  const pending = sources.some((source) => source.query.isPending && !source.query.isError);
  const failed = sources.filter((source) => source.query.isError);
  const rows = [
    canQuotes && quotes.data ? quoteRow(quotes.data) : null,
    canOrders && contracts.data ? contractRow(contracts.data) : null,
    canInstallments && installments.data ? installmentRow(installments.data) : null,
    canDesigns && designs.data ? designRow(designs.data) : null,
    canSamples && samples.data ? sampleRow(samples.data) : null,
    canReturns && returns.data ? returnRow(returns.data) : null,
  ].filter((row): row is TodoRow => row !== null);

  return (
    <SurfaceCard as="section" className="space-y-3">
      <h2 className="font-display text-ink-primary text-base font-semibold">Việc cần làm</h2>
      {pending ? (
        <Skeleton role="status" aria-label="Đang tải việc cần làm" className="h-12 w-full" />
      ) : rows.length > 0 ? (
        <ul className="grid gap-2">
          {rows.map(({ key, icon: Icon, text, wait, href }) => (
            <li key={key}>
              <Link
                href={href}
                className="border-border-default hover:bg-bg-subtle focus-visible:ring-accent flex min-h-11 items-center gap-3 rounded-[var(--r-md)] border px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Icon aria-hidden className="text-ink-tertiary size-4 shrink-0" />
                <span className="text-ink-primary min-w-0 flex-1 font-medium tabular-nums">
                  {text}
                </span>
                {wait ? (
                  <span className="text-ink-tertiary shrink-0 text-xs tabular-nums">{wait}</span>
                ) : null}
                <ChevronRight aria-hidden className="text-ink-tertiary size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      ) : failed.length === 0 ? (
        <p className="text-ink-secondary text-sm">Không có việc nào cần bạn làm lúc này.</p>
      ) : null}
      {!pending && failed.length > 0 ? (
        <div className="text-ink-secondary flex flex-wrap items-center gap-2 text-sm">
          <span>Chưa tải được một phần việc cần làm.</span>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-[var(--r-md)] px-3"
            disabled={failed.some((source) => source.query.isFetching)}
            onClick={() => failed.forEach((source) => void source.query.refetch())}
          >
            <RotateCw aria-hidden className="size-4" />
            Thử lại
          </Button>
        </div>
      ) : null}
    </SurfaceCard>
  );
}
