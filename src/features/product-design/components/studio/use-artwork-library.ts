"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { assignColours, fitsLimit, type ColourContext, type Hex } from "../../engine";
import { optionOf, type PrintOption } from "../../print-option-schema";
import { artworkQuery } from "../../queries";
import type { ArtworkGroup, ArtworkItem, ArtworkKind } from "../../schemas-artwork";
import { colourContext } from "./background-actions";
import { useEditorState, useStudio } from "./studio-context";

/** A drawing the design can take, in the colours it would get. */
export type ArtworkChoice = { item: ArtworkItem; colors: Hex[] };

export type ArtworkLibrary = {
  /** The groups with at least one drawing to offer, in the library's order. */
  groups: { group: ArtworkGroup; items: ArtworkChoice[] }[];
  /** Drawings left out because the chosen print method cannot print them, and why in words. */
  hidden: number;
  reason: string | null;
  /** The plain colour an added element would lie on. */
  ground: Hex | undefined;
  status: "pending" | "error" | "success";
  retrying: boolean;
  retry(): void;
};

/** "Đã ẩn 7 mẫu vì in lụa tối đa 3 màu, lót trắng chiếm 1 màu": what takes the room is said, not only the limit. */
function hiddenReason(count: number, option: PrintOption, ctx: ColourContext): string {
  const method = option.methodName.replace(/^In /, "in ");
  const taken = [
    ...(ctx.print?.underbase && option.whiteCounts ? ["lót trắng chiếm 1 màu"] : []),
    ...(ctx.continuousImage && option.inkMode !== "SPOT" ? ["ảnh chụp chiếm 4 màu"] : []),
  ];
  return [`Đã ẩn ${count} mẫu vì ${method} tối đa ${option.maxColours} màu`, ...taken].join(", ");
}

/**
 * The drawings of `kind` the open design can take, each in the colours a click gives it (`assignColours`), so what the
 * customer sees is what they get. With no print method chosen nothing is left out.
 */
export function useArtworkLibrary(kind: ArtworkKind): ArtworkLibrary {
  const { editor, template, printConfig } = useStudio();
  const document = useEditorState((s) => s.document);
  const activeSurface = useEditorState((s) => s.activeSurface);
  const { data, isError, isPaused, isFetching, refetch } = useQuery(artworkQuery(kind));

  const offered = useMemo(() => {
    const ctx = colourContext(
      { editor, template, printConfig },
      kind === "BACKGROUND" ? "background" : "none",
      { document, activeSurface },
    );
    const choices = new Map<string, ArtworkChoice[]>();
    let hidden = 0;
    for (const item of data?.items ?? []) {
      const colors = fitsLimit(item.colours, ctx) ? assignColours(item.colours, ctx) : null;
      if (!colors) hidden++;
      else choices.set(item.groupId, [...(choices.get(item.groupId) ?? []), { item, colors }]);
    }
    const { print } = ctx;
    const option = optionOf(
      printConfig.printOptions,
      print ? { methodCode: print.methodCode, layout: print.layout } : null,
    );
    return {
      groups: (data?.groups ?? []).flatMap((group) => {
        const items = choices.get(group.id);
        return items ? [{ group, items }] : [];
      }),
      hidden,
      reason: hidden > 0 && option ? hiddenReason(hidden, option, ctx) : null,
      ground: ctx.ground[0],
    };
  }, [editor, template, printConfig, document, activeSurface, kind, data]);

  return {
    ...offered,
    // Offline, a first read waits without failing: say so rather than show a skeleton for ever.
    status: data ? "success" : isError || isPaused ? "error" : "pending",
    retrying: isFetching,
    retry: () => void refetch(),
  };
}
