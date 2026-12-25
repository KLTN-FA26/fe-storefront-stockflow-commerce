"use client";

import { cn } from "@/lib/cn";

import { contextKindLabel } from "../labels";

import { GoodsWindows } from "./goods-windows";
import { ProjectGoods } from "./project-goods";
import { useGoods } from "./use-goods";

import type { Good } from "../goods";
import type { ChatProjectEntry } from "./project-entry-row";
import type { ChatEntryContext } from "./use-chat-entry";
import type { ReactNode } from "react";

function Words({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h1
        id="chat-new-title"
        className="text-chapter leading-[1.08] font-semibold tracking-tight text-balance"
      >
        {title}
      </h1>
      <p className="text-read text-ink-secondary mt-3 max-w-[36em] text-pretty">{children}</p>
    </div>
  );
}

function Pictured({ goods, children }: { goods: readonly Good[]; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
      <GoodsWindows
        goods={goods}
        most={2}
        sizes="(min-width: 64rem) 224px, 160px"
        eager
        className={cn("h-40 shrink-0 lg:h-52", goods.length > 1 ? "w-72 lg:w-96" : "w-40 lg:w-52")}
      />
      <div className="min-w-0 flex-[1_1_18rem]">{children}</div>
    </div>
  );
}

/** What the talk is to be about: anything, or the goods of the project, order or quote the customer comes from. */
export function OpeningHead({
  context,
  projects,
}: {
  context: ChatEntryContext;
  projects: readonly ChatProjectEntry[];
}) {
  const refOf = (kind: string) => (context?.contextKind === kind ? context.contextId : null);
  const { goods, name } = useGoods({ orderId: refOf("ORDER"), quoteId: refOf("QUOTE") });
  if (!context) {
    return (
      <Words title="Quý khách muốn in gì?">
        Nhắn số lượng và ngày cần hàng, gửi kèm logo hoặc tệp in nếu đã có.
      </Words>
    );
  }
  const kind = contextKindLabel(context.contextKind).toLowerCase();
  const about = (name: string | null | undefined) => (
    <Words title={name || `Trao đổi về ${kind}`}>
      {name
        ? `Quý khách muốn trao đổi gì về ${kind} này?`
        : `Tin nhắn đầu tiên mở cuộc trò chuyện về ${kind} Quý khách đang xem.`}
    </Words>
  );
  const project = projects.find(({ id }) => id === refOf("DESIGN_PROJECT"));
  if (project) {
    return (
      <ProjectGoods projectId={project.id}>
        {(goods) =>
          goods ? <Pictured goods={goods}>{about(project.name)}</Pictured> : about(project.name)
        }
      </ProjectGoods>
    );
  }
  return name ? <Pictured goods={goods}>{about(name)}</Pictured> : about(null);
}
