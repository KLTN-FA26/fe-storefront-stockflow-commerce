"use client";

import { QueryClient, skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState } from "react";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { useSeen } from "@/hooks/use-seen";
import { cn } from "@/lib/cn";

import {
  draftPictureKeys,
  drawPicture,
  FOR_GOOD,
  isCurrent,
  keptPictureQuery,
  pictureOfDraft,
  standsByItsFile,
  type DrawDesign,
} from "../draft-pictures";
import { goodsOf } from "./project-goods";

import type { ComponentProps, ReactNode } from "react";
import type { Design } from "../types";

const Tools = createContext<{ draw: DrawDesign; reads: QueryClient } | null>(null);

/**
 * Inside, a draft is drawn, through `draw`, once it comes near the window. What a drawing reads stays in a cache of its
 * own: the studio, opened next, must read the saved document itself.
 */
export function DraftPictures({ draw, children }: { draw: DrawDesign; children: ReactNode }) {
  const [reads] = useState(() => new QueryClient());
  const tools = useMemo(() => ({ draw, reads }), [draw, reads]);
  return <Tools value={tools}>{children}</Tools>;
}

/** The picture of a draft: the last there is of it, until what was saved since is drawn too. */
function useDraftPicture(
  { id, version, previewUrl }: Pick<Design, "id" | "version" | "previewUrl">,
  near: boolean,
) {
  const client = useQueryClient();
  const tools = useContext(Tools);
  const kept = useQuery({ ...keptPictureQuery(id), enabled: near });
  const old = kept.isSuccess && !isCurrent(kept.data, version);
  const drawing = useQuery({
    queryKey: draftPictureKeys.drawing(id, version),
    queryFn:
      near && old && tools
        ? ({ signal }) => drawPicture(client, tools, { id, version }, signal)
        : skipToken,
    ...FOR_GOOD,
  });
  // What the browser keeps is known in a moment: the file sent before it would only flash by.
  const src = kept.isPending ? null : pictureOfDraft(kept.data, { version, previewUrl });
  const coming = kept.isPending || (old && tools !== null && !drawing.isError);
  return { src, pending: src === null && coming };
}

type DesignPictureProps = Omit<
  ComponentProps<typeof GoodsPicture>,
  "ref" | "said" | "src" | "pending"
> & {
  design: Pick<Design, "id" | "status" | "version" | "previewUrl" | "product" | "variant">;
};

function DraftPicture({ design, className, ...field }: DesignPictureProps) {
  const [ref, near] = useSeen<HTMLSpanElement>();
  const picture = useDraftPicture(design, near);
  return (
    <GoodsPicture
      ref={ref}
      {...field}
      said={goodsOf(design).said}
      {...picture}
      className={cn(className, picture.pending && "animate-pulse motion-reduce:animate-none")}
    />
  );
}

/**
 * A design standing as goods: under review or approved by the file it was sent with, a draft by what is saved now (a file
 * it has is of an earlier sending), else by its bare product.
 */
export function DesignPicture({ design, ...field }: DesignPictureProps) {
  if (standsByItsFile(design)) return <GoodsPicture {...field} {...goodsOf(design)} />;
  return <DraftPicture design={design} {...field} />;
}
