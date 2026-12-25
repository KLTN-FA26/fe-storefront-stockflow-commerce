"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { PageNotice } from "@/components/storefront/page-notice";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/number";

import { describeError, isApiError } from "../errors";
import { useOrder } from "../queries";
import { useReorderDraft } from "../reorder-draft";
import { canAskAgain, reorderItems } from "../reorder-items";
import { NextSteps } from "./next-steps";
import { OrderTaskCover, OrderTaskHalted } from "./order-task-cover";
import { OrderTaskSkeleton } from "./order-task-skeleton";
import { ReorderDocket } from "./reorder-docket";
import { ReorderLeftOut } from "./reorder-left-out";
import { ReorderProject, type ReorderProjectAction } from "./reorder-project";

export type { ReorderProjectAction } from "./reorder-project";

const NEXT = [
  {
    title: "Chúng tôi gửi báo giá",
    text: "Nhân viên kinh doanh trả lời trong phần chat của dự án. Đơn giá theo báo giá mới.",
  },
  {
    title: "Quý khách ký hợp đồng",
    text: "Khi Quý khách chấp nhận báo giá, chúng tôi lập đơn mới và gửi hợp đồng để ký.",
  },
  {
    title: "Chúng tôi in và giao",
    text: "Đơn được xác nhận sau khi khoản thanh toán khi ký (nếu có) đã đủ, rồi vào sản xuất.",
  },
];

/** Where the requests stand, in the cover's one sentence. */
function Standing({ asked, sent }: { asked: number; sent: number }) {
  if (asked === 0) return <p>Không có mặt hàng nào đặt lại được.</p>;
  if (sent === asked) return <p>Đã gửi hết yêu cầu báo giá.</p>;
  return asked > 1 ? (
    <p className="tabular-nums">
      Mỗi dự án gửi một yêu cầu báo giá. Đã gửi {formatNumber(sent)}/{formatNumber(asked)}.
    </p>
  ) : (
    <p>Quý khách chọn số thùng cho lần này, rồi gửi yêu cầu báo giá.</p>
  );
}

/**
 * `/account/orders/{id}/reorder`: an old order read as new quote requests (HOP-DONG-API-B §B6), one per design project,
 * sent one after the other. Lines that cannot be asked again stay listed with why, and are left out. "Chat tư vấn"
 * stays for anything the form does not cover.
 */
export function ReorderScreen({
  orderId,
  renderProjectAction,
}: {
  orderId: string;
  renderProjectAction: (action: ReorderProjectAction) => ReactNode;
}) {
  const draft = useReorderDraft(orderId);
  // For the pictures, the names and the total of last time; nothing waits for it, and nothing fails with it.
  const order = useOrder(orderId);
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());

  if (draft.isPending) return <OrderTaskSkeleton label="Đang đọc đơn cũ" />;
  const chat = (
    <Link href={STORE_ROUTES.chat.about("ORDER", orderId)} className={cta({ look: "outline" })}>
      Chat tư vấn
    </Link>
  );
  if (!draft.data) {
    return (
      <OrderTaskHalted orderId={orderId} orderNumber={order.data?.orderNumber} title="Đặt lại">
        {isApiError(draft.error) && draft.error.status === 404 ? (
          <PageNotice alert title="Không đặt lại được đơn này" action={chat}>
            Quý khách nhắn cho chúng tôi để được báo giá.
          </PageNotice>
        ) : (
          <PageNotice
            title="Chưa đọc được đơn cũ"
            onRetry={() => void draft.refetch()}
            retrying={draft.isFetching}
            action={chat}
          >
            {describeError(draft.error)}
          </PageNotice>
        )}
      </OrderTaskHalted>
    );
  }

  const { projects, withoutProject, deliveryAddressId, desiredBatchCount } = draft.data;
  const askable = projects.filter(({ lines }) => lines.some(canAskAgain));
  const next = askable.find(({ projectId }) => !sent.has(projectId))?.projectId;
  // `isLoading`, not `isPending`: an id that is none is never asked for, and would stay pending for good.
  const picturesPending = order.isLoading;
  return (
    <div data-full="">
      <OrderTaskCover
        orderId={orderId}
        orderNumber={order.data?.orderNumber}
        title="Đặt lại"
        aside={order.data ? <ReorderDocket order={order.data} /> : null}
      >
        <div role="status">
          <Standing
            asked={askable.length}
            sent={askable.filter(({ projectId }) => sent.has(projectId)).length}
          />
        </div>
      </OrderTaskCover>
      <div className={cn(deskColumn, "space-y-14 pt-10 pb-20")}>
        {projects.map((project) => (
          <ReorderProject
            key={project.projectId}
            project={project}
            order={order.data}
            picturesPending={picturesPending}
            sent={sent.has(project.projectId)}
            renderAction={(asked, lines) =>
              renderProjectAction({
                project: asked,
                lines,
                deliveryAddressId: deliveryAddressId ?? null,
                desiredBatchCount: desiredBatchCount ?? null,
                current: asked.projectId === next,
                onSent: () => setSent((now) => new Set([...now, asked.projectId])),
              })
            }
          />
        ))}
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <div className="min-w-0 space-y-14">
            {withoutProject.length > 0 ? (
              <section aria-labelledby="reorder-without-project">
                <h2 id="reorder-without-project" className="text-section mb-5 font-semibold">
                  Hàng không thuộc dự án
                </h2>
                <ReorderLeftOut goods={reorderItems(withoutProject, order.data)} />
              </section>
            ) : null}
            {askable.length > 0 ? <NextSteps steps={NEXT} /> : null}
          </div>
          <section aria-labelledby="reorder-help" className="border-border-default border-t pt-8">
            <h2 id="reorder-help" className="text-support font-semibold">
              Cần thêm hàng khác?
            </h2>
            <p className="text-note text-ink-secondary mt-1 mb-4 text-pretty">
              Quý khách nhắn cho chúng tôi để được báo giá.
            </p>
            {chat}
          </section>
        </div>
      </div>
    </div>
  );
}
