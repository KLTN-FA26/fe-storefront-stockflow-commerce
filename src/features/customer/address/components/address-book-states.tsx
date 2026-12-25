"use client";

import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";
import { ApiError } from "@/lib/api/error";
import { cn } from "@/lib/cn";

import { describeError } from "../errors";
import { labelRoom, labelRow } from "./address-book";

/** The labels' places, while the book is being read. */
export function AddressListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải sổ địa chỉ"
      className="@container animate-pulse motion-reduce:animate-none"
    >
      <span className="bg-bg-muted mt-0.5 mb-5 block h-6 w-32 rounded-[var(--r-sm)]" />
      <div className={labelRow}>
        {[0, 1, 2].map((label) => (
          <div key={label} className={cn("bg-bg-subtle min-h-[19rem] px-7 pt-8", labelRoom)}>
            {["h-6 w-48", "mt-3 h-5 w-32", "mt-6 h-5 w-56", "mt-2 h-5 w-72"].map((line) => (
              <span
                key={line}
                className={cn("bg-bg-muted block max-w-full rounded-[var(--r-sm)]", line)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AddressFormSkeleton() {
  return (
    <div role="status" aria-label="Đang tải địa chỉ" className="max-w-[46rem]">
      <span
        aria-hidden="true"
        className="grid animate-pulse gap-x-6 gap-y-7 motion-reduce:animate-none sm:grid-cols-2"
      >
        {[0, 1, 2, 3, 4, 5].map((field) => (
          <span key={field} className="space-y-2">
            <span className="bg-bg-muted block h-5 w-32 rounded-[var(--r-sm)]" />
            <span className="bg-bg-muted block h-12 rounded-[var(--r-sm)]" />
          </span>
        ))}
      </span>
    </div>
  );
}

interface FailedReadProps {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}

/** Query failure: distinguishes "no customer profile" from network/4xx/5xx/contract errors. */
export function AddressLoadError({ error, onRetry, retrying }: FailedReadProps) {
  if (error instanceof ApiError && error.code === "CUSTOMER_NOT_FOUND") {
    return (
      <PageNotice title="Chưa có hồ sơ khách hàng">
        Tài khoản đăng nhập này chưa được nối với hồ sơ khách hàng nào nên chưa có sổ địa chỉ.
      </PageNotice>
    );
  }
  return (
    <PageNotice title="Chưa tải được sổ địa chỉ" retrying={retrying} onRetry={onRetry}>
      {describeError(error)}
    </PageNotice>
  );
}

/** A background refetch failed while older data is still on screen. */
export function AddressStaleNotice({ error, onRetry, retrying }: FailedReadProps) {
  return (
    <Notice title="Chưa cập nhật được sổ địa chỉ" retrying={retrying} onRetry={onRetry}>
      Đây là các địa chỉ đã tải trước đó. {describeError(error)}
    </Notice>
  );
}
