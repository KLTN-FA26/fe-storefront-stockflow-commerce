"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";

import { cn } from "@/lib/cn";

import { GoodsWindows } from "./goods-windows";
import { NoDesignYet, ProjectGoods } from "./project-goods";
import { rowShape, rowTint } from "./talk-row";

/** A design project of the customer's, as the inbox lists it before it has a conversation of its own. */
export interface ChatProjectEntry {
  id: string;
  name: string;
}

/**
 * One project nobody wrote about yet: it opens the first message about the project (BE C1 with a DESIGN_PROJECT context
 * resolves the project's own conversation, `openOfProject`).
 */
export function ProjectEntryRow({
  project,
  current,
}: {
  project: ChatProjectEntry;
  current: boolean;
}) {
  return (
    <Link
      href={STORE_ROUTES.chat.about("DESIGN_PROJECT", project.id)}
      aria-current={current ? "page" : undefined}
      className={cn(rowShape, rowTint(current))}
    >
      <ProjectGoods projectId={project.id}>
        {(goods) =>
          goods ? (
            <GoodsWindows goods={goods} most={1} sizes="56px" className="size-14 shrink-0" />
          ) : (
            <NoDesignYet className="size-14 shrink-0" />
          )
        }
      </ProjectGoods>
      <span className="min-w-0 flex-1">
        <span className="text-support block truncate font-semibold">{project.name}</span>
        <span className="text-note text-ink-secondary block">Bắt đầu trao đổi</span>
      </span>
    </Link>
  );
}
