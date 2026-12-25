"use client";

import { RefreshCw } from "lucide-react";

import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";

import { describeDesignError } from "../errors";

/** React Query pauses a fetch while offline: still pending, no data, no error. Say why it waits. */
export function DesignWaitingNotice() {
  return (
    <Notice title="Đang chờ kết nối">
      Danh sách sẽ tự tải lại khi có mạng hoặc khi Quý khách quay lại trang này.
    </Notice>
  );
}

/** For the design tool and its launcher; the pages say it with `Notice` or `PageNotice`. */
export function RetryButton({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 rounded-[var(--r-md)] px-4"
      onClick={onRetry}
      disabled={retrying}
    >
      <RefreshCw aria-hidden className="mr-2 size-4" />
      {retrying ? "Đang thử lại..." : "Thử lại"}
    </Button>
  );
}

export function DesignLoadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <Notice urgent title="Chưa tải được các bản thiết kế" onRetry={onRetry} retrying={retrying}>
      {describeDesignError(error)}
    </Notice>
  );
}
