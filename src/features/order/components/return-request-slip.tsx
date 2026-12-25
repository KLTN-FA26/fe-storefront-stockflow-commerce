import { cta } from "@/components/storefront/cta";
import { cn } from "@/lib/cn";

import { SlipGoodsList, type SlipGoods } from "./slip-goods";

import type { ReactNode } from "react";

/** One line of the slip: what it is about, and what was given for it; what is missing says so, louder once it was asked for. */
function Entry({
  name,
  given,
  missing,
  asked,
}: {
  name: string;
  given: ReactNode;
  missing: string;
  asked: boolean;
}) {
  return (
    <div className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4">
      <dt className="text-ink-secondary">{name}</dt>
      <dd
        className={cn(
          "tabular-nums",
          given ? "font-semibold" : asked ? "text-danger-ink font-semibold" : "text-ink-secondary",
        )}
      >
        {given || missing}
      </dd>
    </div>
  );
}

/** The claim as it will be sent, on the slip it stays on afterwards: the goods, what is wrong, how many photos show it. */
export function ReturnRequestSlip({
  goods,
  reason,
  photos,
  asked = {},
  children,
}: {
  goods: readonly SlipGoods[];
  reason: string | null;
  photos: number;
  /** What the last attempt to send found missing. */
  asked?: { goods?: boolean; reason?: boolean; photos?: boolean };
  /** The way to send it. */
  children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="return-slip-heading"
      data-sheet=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2 id="return-slip-heading" className="text-sub font-semibold">
        Phiếu trả hàng
      </h2>
      {goods.length > 0 ? <SlipGoodsList goods={goods} className="mt-3" /> : null}
      <dl
        className={cn(
          "text-note border-border-default space-y-2 border-t pt-3",
          goods.length === 0 && "mt-3",
        )}
      >
        {goods.length === 0 ? (
          <Entry name="Hàng trả" given={null} missing="Chưa chọn" asked={asked.goods ?? false} />
        ) : null}
        <Entry name="Lỗi" given={reason} missing="Chưa chọn" asked={asked.reason ?? false} />
        <Entry
          name="Ảnh"
          given={photos > 0 ? `${photos} ảnh` : null}
          missing="Chưa có"
          asked={asked.photos ?? false}
        />
      </dl>
      {children}
    </section>
  );
}

/** The button of the slip and what is said about sending: why it failed, or that it waits for the network. */
export function ReturnRequestSend({
  pending,
  paused,
  error,
}: {
  pending: boolean;
  paused: boolean;
  error: string | undefined;
}) {
  return (
    <div className="mt-5">
      {error ? (
        <p role="alert" className="text-danger-ink text-note mb-4 font-medium text-pretty">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={cn(
          cta({ size: "screen" }),
          "w-full cursor-pointer disabled:cursor-default disabled:opacity-50",
        )}
      >
        {pending ? "Đang gửi..." : "Gửi yêu cầu trả hàng"}
      </button>
      {paused ? (
        <p role="status" className="text-note mt-3 text-pretty">
          Đang mất kết nối. Yêu cầu sẽ được gửi khi có mạng trở lại, Quý khách đừng đóng trang này.
        </p>
      ) : null}
    </div>
  );
}
