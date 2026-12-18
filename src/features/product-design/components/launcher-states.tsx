"use client";

import Link from "next/link";
import { Loader2, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";

import { BRAND, CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { Alert, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { loginUrl } from "@/lib/auth/safe-next";
import { cn } from "@/lib/cn";

import { useVariantId } from "../queries";

import { RetryButton } from "./design-list-states";

/**
 * The launcher lives in the studio route group, which has no storefront header: it frames itself with a slim bar (the
 * brand, the products, the design projects and the orders), so a customer whose design could not start still has a
 * way to the rest of the site instead of a bare page.
 */
export function LauncherFrame({
  children,
  wide = false,
}: {
  children: ReactNode;
  /** A step with several cards side by side (the print choice): a wide column from the top, not a centred box. */
  wide?: boolean;
}) {
  const link =
    "text-ink-secondary hover:text-ink-primary focus-visible:ring-accent inline-flex min-h-11 items-center rounded-[var(--r-md)] px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none";
  return (
    <>
      <header className="bg-bg-surface border-border-default border-b">
        <nav
          aria-label="Điều hướng"
          className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-1 px-4 sm:px-6"
        >
          <Link
            href="/"
            aria-label={`${BRAND.name} – Trang chủ`}
            className="font-display focus-visible:ring-accent mr-3 rounded-sm text-lg font-bold tracking-tight focus-visible:ring-2 focus-visible:outline-none"
          >
            <span>{BRAND.wordmark.primary}</span>
            <span className="text-accent">{BRAND.wordmark.accent}</span>
          </Link>
          <Link href={STORE_ROUTES.catalog.list} className={link}>
            Sản phẩm
          </Link>
          <Link href={STORE_ROUTES.design.projects} className={link}>
            Dự án thiết kế
          </Link>
          <Link href={STORE_ROUTES.account.orders.list} className={link}>
            Đơn hàng
          </Link>
        </nav>
      </header>
      <main
        className={cn(
          "mx-auto flex w-full flex-1 flex-col gap-4 p-4 sm:p-6",
          wide ? "max-w-4xl sm:py-8" : "max-w-lg justify-center",
        )}
      >
        {children}
      </main>
    </>
  );
}

/**
 * "Chat với Sale" about the variant of the launcher link (chat kind VARIANT, 16 BR-02; chốt 2026-12-02): the variant's
 * id is read by its slug; until it is known (or if it cannot be read) the chat opens without a context rather than not
 * at all.
 */
export function ProductChatLink({
  variantSlug,
  variantId: knownId,
  variant = "default",
  className,
}: {
  variantSlug: string;
  /** The variant's id when the page already has it (the variant page): then nothing is read. */
  variantId?: string | undefined;
  variant?: "default" | "outline";
  className?: string;
}) {
  const fetched = useVariantId(variantSlug, knownId === undefined);
  const variantId = knownId ?? fetched;
  return (
    <Button
      asChild
      variant={variant}
      className={cn("min-h-11 rounded-[var(--r-md)] px-5", className)}
    >
      <Link
        href={variantId ? STORE_ROUTES.chat.about("VARIANT", variantId) : STORE_ROUTES.chat.new}
      >
        <MessageCircle aria-hidden className="size-4" />
        {CHAT_WITH_SALES}
      </Link>
    </Button>
  );
}

export function LauncherLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-12 text-center">
      <Loader2 className="text-accent size-6 animate-spin" aria-hidden="true" />
      <p className="text-ink-secondary text-sm">{label}</p>
    </div>
  );
}

/** The variant cannot take a design: say why, and offer the Sales chat. */
export function LauncherNoPrintConfig({
  unavailable = false,
  backHref,
  variantSlug,
}: {
  /**
   * The variant has a print configuration but takes no designs: it is no longer ACTIVE (BLOCKED,
   * OBSOLETE), or its product is not APPROVED or PUBLISHED.
   */
  unavailable?: boolean;
  backHref: string;
  /** The variant, so the Sales chat is about it. */
  variantSlug: string;
}) {
  return (
    <EmptyState
      title={
        unavailable
          ? "Quy cách này hiện không còn nhận thiết kế."
          : "Quy cách này chưa nhận thiết kế."
      }
      description="Bạn vẫn có thể nhắn Sale để được tư vấn in theo yêu cầu."
      action={
        <div className="flex flex-wrap justify-center gap-3">
          <ProductChatLink variantSlug={variantSlug} />
          <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-5">
            <Link href={backHref}>Quay lại sản phẩm</Link>
          </Button>
        </div>
      }
    />
  );
}

/**
 * A draft of this variant that nobody has drawn on is already there: ask whether to go on with it instead of adding
 * another to the 50-draft limit (S08-11).
 */
export function LauncherResume({
  name,
  onContinue,
  onNew,
}: {
  name: string;
  onContinue: () => void;
  onNew: () => void;
}) {
  return (
    <EmptyState
      title="Tiếp tục bản nháp gần nhất?"
      description={`Bạn đã có bản nháp “${name}” của quy cách này, chưa chỉnh sửa gì. Tiếp tục bản đó hay tạo bản mới?`}
      action={
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            type="button"
            className="min-h-11 rounded-[var(--r-md)] px-5"
            onClick={onContinue}
          >
            Tiếp tục bản nháp
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-[var(--r-md)] px-5"
            onClick={onNew}
          >
            Tạo bản mới
          </Button>
        </div>
      }
    />
  );
}

/** The customer already holds the most drafts a customer may (docs 12 B37). */
export function LauncherDraftLimit({ limit }: { limit: number }) {
  return (
    <EmptyState
      title={`Bạn đã có ${limit} bản nháp`}
      description="Hãy xoá bớt bản nháp không dùng đến trong các dự án thiết kế trước khi tạo bản mới."
      action={
        <Button asChild className="min-h-11 rounded-[var(--r-md)] px-5">
          <Link href={STORE_ROUTES.design.projects}>Xem dự án thiết kế</Link>
        </Button>
      }
    />
  );
}

/** `from` is the launcher link itself, so signing in brings the customer straight back to it. */
export function LauncherSignIn({ from }: { from: string }) {
  return (
    <EmptyState
      title="Đăng nhập để bắt đầu thiết kế"
      description="Đăng nhập để tạo thiết kế, lưu tiến độ và xem lại các thiết kế của bạn."
      action={
        <Button asChild className="min-h-11 rounded-[var(--r-md)] px-5">
          <Link href={loginUrl(from)}>Đăng nhập</Link>
        </Button>
      }
    />
  );
}

export function LauncherError({
  title,
  message,
  onRetry,
  retrying,
  backHref,
  backLabel = "Quay lại sản phẩm",
  chatVariantSlug,
}: {
  title: string;
  message: string;
  /** Absent when trying again cannot help. */
  onRetry?: () => void;
  retrying?: boolean;
  backHref: string;
  backLabel?: string;
  /** When trying again cannot help, the way on is Sales: a chat about this variant. */
  chatVariantSlug?: string;
}) {
  return (
    <div className="space-y-4">
      <Alert tone="danger" title={title}>
        {message}
      </Alert>
      <div className="flex flex-wrap gap-3">
        {onRetry ? <RetryButton onRetry={onRetry} retrying={retrying ?? false} /> : null}
        {!onRetry && chatVariantSlug ? <ProductChatLink variantSlug={chatVariantSlug} /> : null}
        <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      </div>
    </div>
  );
}

/**
 * `/design/new` without a product and variant to design. The page opens the "Thiết kế mới" dialog over it (S08-11); this
 * is what stays behind when it is closed: say what is missing and offer to choose again, or to look at the products.
 */
export function LauncherMissingProduct({ onChoose }: { onChoose?: () => void }) {
  return (
    <LauncherFrame>
      <EmptyState
        title="Chưa chọn quy cách để thiết kế"
        description="Hãy chọn một sản phẩm in được và quy cách bạn muốn thiết kế."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            {onChoose ? (
              <Button
                type="button"
                className="min-h-11 rounded-[var(--r-md)] px-5"
                onClick={onChoose}
              >
                Chọn sản phẩm
              </Button>
            ) : null}
            <Button
              asChild
              variant={onChoose ? "outline" : "default"}
              className="min-h-11 rounded-[var(--r-md)] px-5"
            >
              <Link href={STORE_ROUTES.catalog.list}>Xem sản phẩm</Link>
            </Button>
          </div>
        }
      />
    </LauncherFrame>
  );
}
