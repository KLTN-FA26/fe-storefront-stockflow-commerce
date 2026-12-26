"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { STORE_ROUTES } from "@/constants";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { cn } from "@/lib/cn";

import { describeDesignError } from "../errors";
import { isReturned } from "../lifecycle";
import { useCreateRevision } from "../mutations";
import { DesignState, designPrint, type TileQuote } from "./design-state";
import { DesignStep } from "./design-step";
import { DesignTileMenu } from "./design-tile-menu";
import { printLine, productLine } from "./design-words";
import { goodsOf, designPanes } from "./project-goods";

import type { Design } from "../types";

/**
 * As high as the window leaves room for under the header and the cover, with the name and the step of each design still
 * in sight below: a picture that pushes them out of the first window has the customer look for the button.
 */
const HEIGHT = "h-56 lg:h-[clamp(11rem,calc(100svh-30rem),20rem)]";
const HEIGHT_ALONE = "h-60 lg:h-[clamp(14rem,calc(100svh-25rem),24rem)]";

/**
 * One design of a project: the thing itself, large on the ground of its kind, then its name, where it stands with the
 * one thing to do about it, and how it is printed. The whole of it opens the design.
 */
export function DesignTile({
  design,
  projectId,
  open,
  alone = false,
  eager = false,
  asksMore = false,
  onAsk,
  onDelete,
  ...quoted
}: {
  design: Design;
  projectId: string;
  /** The project is open: its designs can be moved to another one. */
  open: boolean;
  /** The only one there is: its words beside it, across the page. */
  alone?: boolean;
  /** In the first window: its picture is not waited with. */
  eager?: boolean;
  /** It is on a quote, or being priced, and one more may be asked for it. */
  asksMore?: boolean;
  onAsk: (() => void) | null;
  onDelete: (design: Design) => void;
} & TileQuote) {
  const router = useRouter();
  const revise = useCreateRevision();
  const { name } = design;
  const print = printLine(design);
  const small = designPrint(design, quoted);
  const reason = isReturned(design) ? design.lastReturn?.reason : null;
  return (
    <article
      className={cn(
        "relative flex h-full flex-col",
        alone &&
          "lg:grid lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] lg:items-center lg:gap-x-12",
      )}
    >
      <GoodsPicture
        {...goodsOf(design)}
        alt={`Bản xem trước ${name}`}
        sizes={alone ? "(min-width: 64rem) 50rem, 100vw" : "(min-width: 48rem) 40rem, 100vw"}
        tall={0.86}
        rise={0.07}
        eager={eager}
        className={cn("rounded-[var(--r-md)]", alone ? HEIGHT_ALONE : HEIGHT, designPanes)}
      />
      <div className={cn("mt-3 min-w-0", alone && "lg:mt-0")}>
        <div className="flex items-start justify-between gap-3">
          <h3
            className={cn(
              "line-clamp-2 min-w-0 font-semibold break-words",
              alone ? "text-section" : "text-sub",
            )}
          >
            <Link
              href={STORE_ROUTES.design.detail(design.id)}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[var(--r-sm)] focus-visible:after:outline-2 focus-visible:after:outline-offset-4"
            >
              {name}
            </Link>
          </h3>
          <DesignTileMenu
            design={design}
            projectId={projectId}
            open={open}
            revising={revise.isPending}
            onAskMore={asksMore ? onAsk : null}
            onRevise={() =>
              revise.mutate(design.id, {
                onSuccess: (made) => router.push(STORE_ROUTES.design.detail(made.id)),
              })
            }
            onDelete={() => onDelete(design)}
          />
        </div>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <DesignState design={design} />
          <DesignStep design={design} onAsk={onAsk} {...quoted} />
        </div>
        {reason ? (
          <p className="text-support mt-2 max-w-[34em] text-pretty break-words">{reason}</p>
        ) : null}
        <p className="text-support text-ink-secondary mt-2 text-pretty break-words">
          {productLine(design)}
          {print ? `. ${print}` : null}
        </p>
        {small ? (
          <p className="text-note text-ink-secondary text-pretty tabular-nums">{small}</p>
        ) : null}
        {revise.isError ? (
          <p role="alert" className="text-note text-danger-ink mt-2">
            {describeDesignError(revise.error)}
          </p>
        ) : null}
      </div>
    </article>
  );
}
