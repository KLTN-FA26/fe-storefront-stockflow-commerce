"use client";

import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { NOTIFICATION_CONFIG, NOTIFICATION_LABELS } from "@/constants/notifications";

import { cn } from "@/lib/cn";

import { headerAction } from "@/components/storefront/shell/header-style";
import { UnreadMark } from "@/components/storefront/shell/unread-mark";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { useMarkAllRead, useMarkRead } from "../mutations";
import { useInboxOwner, useMyInbox, useMyUnreadCount } from "../queries";
import { NotificationItems } from "./notification-items";

import type { NotificationItem } from "../types";

const L = NOTIFICATION_LABELS;

/**
 * Customer-only header action. Without an inbox owner (anonymous, expired token, no user id) nothing
 * is fetched or shown.
 */
export function NotificationBell() {
  const router = useRouter();
  const owner = useInboxOwner();
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(0);
  const inbox = useMyInbox({ page, unreadOnly, size: NOTIFICATION_CONFIG.pageSize });
  const count = useMyUnreadCount(inbox.isSuccess);
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const unreadCount = count.data ?? inbox.data?.unreadCount ?? 0;
  // Mark-all-read (or rows read elsewhere) can shrink the unread filter below the current page;
  // step back to the last page that exists instead of an empty page with no pager.
  const lastPage = Math.max(0, (inbox.data?.totalPages ?? 1) - 1);
  if (inbox.data && page > lastPage) setPage(lastPage);

  const select = (item: NotificationItem) => {
    if (!item.read) markRead.mutate(item.id, { onError: () => toast.error(L.updateError) });
    if (item.link) {
      setOpen(false);
      router.push(item.link);
    }
  };

  if (owner === null) return null;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void inbox.refetch();
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(headerAction, "cursor-pointer px-0")}
          aria-label={unreadCount ? L.badge(unreadCount) : L.title}
          aria-expanded={open}
        >
          <span className="relative inline-flex">
            <Bell className="size-5" aria-hidden />
            <UnreadMark count={unreadCount} />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        tabIndex={-1}
        aria-labelledby={titleId}
        // Not on the first button, which would mark everything as read at a second Enter.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
        }}
        className="bg-bg-surface text-ink-primary border-border-strong w-[27rem] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-[var(--r-sm)] border p-0 shadow-[var(--sh-leaf)] ring-0"
      >
        <div className="flex items-center justify-between gap-4 px-5 pt-4">
          <h2
            id={titleId}
            ref={title}
            tabIndex={-1}
            className="text-sub font-semibold outline-none"
          >
            {L.title}
          </h2>
          {/* Nothing unread, nothing to mark (UX round 3, K15): no button that does nothing. */}
          {unreadCount > 0 ? (
            <button
              type="button"
              className="text-note min-h-11 cursor-pointer font-semibold underline underline-offset-4 disabled:opacity-60"
              disabled={markAll.isPending}
              onClick={() =>
                markAll.mutate(undefined, {
                  // The button goes with the last unread notice: the keyboard stays in the panel.
                  onSuccess: () => title.current?.focus(),
                  onError: () => toast.error(L.updateError),
                })
              }
            >
              {L.markAllRead}
            </button>
          ) : null}
        </div>
        <div className="border-border-default flex gap-6 border-b px-5">
          {([false, true] as const).map((onlyUnread) => (
            <button
              key={String(onlyUnread)}
              type="button"
              className="text-note text-ink-secondary hover:text-ink-primary aria-pressed:text-ink-primary aria-pressed:after:bg-ink-primary relative min-h-11 cursor-pointer font-medium after:absolute after:inset-x-0 after:-bottom-px after:h-0.5"
              aria-pressed={unreadOnly === onlyUnread}
              onClick={() => {
                setUnreadOnly(onlyUnread);
                setPage(0);
              }}
            >
              {onlyUnread ? L.unreadOnly : L.all}
            </button>
          ))}
        </div>
        <div className="max-h-[min(30rem,60svh)] overflow-y-auto" aria-busy={inbox.isFetching}>
          {inbox.isPending ? (
            <p className="text-note text-ink-secondary px-5 py-8">{L.loading}</p>
          ) : inbox.isError ? (
            <div className="text-note flex flex-col items-start gap-2 px-5 py-6">
              <p role="alert" className="text-danger-ink">
                {L.error}
              </p>
              <Button type="button" className="min-h-11" onClick={() => void inbox.refetch()}>
                {L.retry}
              </Button>
            </div>
          ) : inbox.data?.items.length === 0 ? (
            <p className="text-note text-ink-secondary px-5 py-8">
              {unreadOnly ? L.emptyUnread : L.empty}
            </p>
          ) : (
            <NotificationItems items={inbox.data?.items ?? []} onSelect={select} />
          )}
        </div>
        {inbox.data && inbox.data.totalPages > 1 && (
          <div className="border-border-default text-note flex items-center justify-between gap-2 border-t px-3 py-1.5">
            <Button
              type="button"
              variant="ghost"
              className="text-note min-h-11 rounded-[var(--r-sm)] font-semibold"
              disabled={!inbox.data.hasPrevious}
              onClick={() => setPage((p) => p - 1)}
            >
              {L.previous}
            </Button>
            <span className="text-ink-secondary tabular-nums">
              {L.page(page + 1, inbox.data.totalPages)}
            </span>
            <Button
              type="button"
              variant="ghost"
              className="text-note min-h-11 rounded-[var(--r-sm)] font-semibold"
              disabled={!inbox.data.hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              {L.next}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
