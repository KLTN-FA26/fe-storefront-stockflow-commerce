"use client";

import Link from "next/link";

import { DEAL_STEPS, stepReached } from "@/lib/domain/deal-steps";
import { cn } from "@/lib/cn";

import { PathLine } from "@/components/storefront/desk/path-line";

import { askNote } from "../asks";
import { messageDealOf } from "../deal-selectors";
import { docketOf } from "../docket-model";
import { dayMonth } from "../when";

import { useDealGoods } from "./deal-tag";
import { NextStep, OtherAsks } from "./docket-asks";
import { quietLink } from "./docket-links";
import { DocketRows } from "./docket-rows";
import { GoodsWindows } from "./goods-windows";

import type { Ask } from "../asks";
import type { ChatDeal, ChatMessage } from "../types";
import type { JumpTo } from "./docket-asks";
import type { ReactNode } from "react";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One deal: its goods, where it stands, what the customer does next, and its papers in the order of the work. */
export function DocketDeal({
  deal,
  deals,
  own,
  others,
  talkName,
  timeline,
  choice,
  onJump,
  children,
}: {
  deal: ChatDeal;
  /** All the deals of the talk: with several of them the day tells which one this is. */
  deals: readonly ChatDeal[];
  /** What this deal asks of the customer, the most pressing first. */
  own: readonly Ask[];
  /** What waits besides the first of them, in the whole talk. */
  others: readonly Ask[];
  /** What the talk is called at its head, not said again here. */
  talkName: string;
  timeline: readonly ChatMessage[];
  /** The deals to choose from, when there are several. */
  choice: ReactNode;
  onJump: JumpTo;
  children: ReactNode;
}) {
  const { goods, name, day } = useDealGoods(messageDealOf(deal));
  const docket = docketOf(deal, timeline, own);
  const place = stepReached(docket.steps);
  const request = deal.requests.find(({ messageId }) => messageId);
  const [ask] = own;
  const note = ask ? askNote(ask) : null;
  return (
    <div className="big:gap-5 big:pt-5 flex flex-col gap-4 px-6 pt-4 pb-8">
      {choice}
      <GoodsWindows
        key={deal.key}
        goods={goods}
        sizes="(min-width: 80rem) 24vw, 100vw"
        eager
        className="big:h-48 h-36 w-full shrink-0"
      />
      <div>
        {deals.length > 1 && day ? (
          <p className="text-note text-ink-secondary tabular-nums">
            {deal.order ? "Đơn đặt ngày" : "Báo giá ngày"} {dayMonth(day)}
          </p>
        ) : null}
        <h2
          className={cn("text-support font-semibold text-pretty", name === talkName && "sr-only")}
        >
          {name}
        </h2>
        <p className="mt-0.5 flex items-baseline justify-between gap-4">
          <span className="text-sub leading-tight font-semibold text-pretty">{docket.state}</span>
          {place.id ? (
            <span aria-hidden="true" className="text-note shrink-0 tabular-nums">
              Bước {place.number}/{DEAL_STEPS.length}
            </span>
          ) : null}
        </p>
        {note ? <p className="text-note mt-1 tabular-nums">{capital(note)}</p> : null}
        <PathLine steps={docket.steps} className="mt-3" />
      </div>
      {ask ? <NextStep ask={ask} onJump={onJump} /> : null}
      <OtherAsks asks={others} deals={deals} shown={deal} onJump={onJump} />
      <DocketRows rows={docket.rows} />
      <div>
        {docket.href ? (
          <Link href={docket.href} className={cn(quietLink, "font-semibold")}>
            {deal.order ? "Mở trang đơn" : "Mở báo giá"}
            {docket.number ? (
              <span className="ml-2 font-normal tabular-nums no-underline">{docket.number}</span>
            ) : null}
          </Link>
        ) : null}
        {request?.messageId ? (
          <button
            type="button"
            onClick={() => onJump({ id: request.messageId ?? "", seq: request.seq })}
            className={quietLink}
          >
            Xem yêu cầu đã gửi
          </button>
        ) : null}
        {children}
      </div>
    </div>
  );
}
