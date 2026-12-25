"use client";

import { onTone } from "@/constants/tones";

import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/text/initials";

import { Logo } from "@/components/shared/Logo";

import { talkOrdersOf } from "../talk-name";

import { GoodsWindows } from "./goods-windows";
import { NoDesignYet, ProjectGoods } from "./project-goods";
import { useGoods } from "./use-goods";

import type { Good } from "../goods";
import type { ChatConversation } from "../types";

/** The goods of the order a conversation came to last; null for a talk about no order. */
export function useTalkGoods(conversation: Pick<ChatConversation, "contexts"> | undefined) {
  const orderId = conversation ? talkOrdersOf(conversation)[0]?.refId : undefined;
  const { goods } = useGoods({ orderId });
  return orderId ? goods : null;
}

/**
 * What a conversation looks like in a list: its goods on their ground, those of its project as the project's page
 * shows them, else those of its order;
 * a talk about nothing in particular shows who answers it.
 */
export function TalkPicture({
  conversation,
  className,
  sizes = "56px",
}: {
  conversation: ChatConversation;
  className?: string;
  sizes?: string;
}) {
  const goods = useTalkGoods(conversation);
  const { project } = conversation;
  const shape = cn("size-14 shrink-0 rounded-[var(--r-sm)]", className);
  const shown = (known: readonly Good[]) => (
    <GoodsWindows goods={known} most={1} sizes={sizes} className={shape} />
  );
  if (project) {
    return (
      <ProjectGoods projectId={project.id}>
        {(designed) =>
          designed ? shown(designed) : goods ? shown(goods) : <NoDesignYet className={shape} />
        }
      </ProjectGoods>
    );
  }
  if (goods) return shown(goods);
  return (
    <span
      {...onTone("kraft")}
      aria-hidden="true"
      className={cn(
        "bg-bg-surface text-ink-primary text-support flex items-center justify-center font-semibold",
        shape,
      )}
    >
      {initialsOf(conversation.assignedAgentName ?? "") || (
        <Logo variant="mark" height={28} decorative />
      )}
    </span>
  );
}
