"use client";

import { useMemo } from "react";

import {
  assignColours,
  designInColour,
  fitsLimit,
  type ColourContext,
  type Hex,
} from "../../engine";
import { optionOf, type PrintOption } from "../../print-option-schema";
import type { ArtworkGroup } from "../../schemas-artwork";
import { colourContext } from "./background-actions";
import { useEditorState, useStudio } from "./studio-context";

/**
 * An item of the design library the design can take, in the colours it would get; in a design in one ink, those it gets
 * when the design has its many colours again.
 */
export type LibraryChoice<T> = { item: T; colors: Hex[] };

/** What of the library a design can take, and why the rest is left out. */
export type LibraryOffer<T> = {
  /** The groups with at least one item to offer, in the library's order. */
  groups: { group: ArtworkGroup; items: LibraryChoice<T>[] }[];
  /** Items left out because the chosen print method cannot print them, and why in words. */
  hidden: number;
  reason: string | null;
  /** The plain colour an added element would lie on. */
  ground: Hex | undefined;
};

type Read<T> = { data: { groups: ArtworkGroup[]; items: T[] } | undefined } & {
  isError: boolean;
  isPaused: boolean;
  isFetching: boolean;
  refetch(): unknown;
};

/** How a gallery stands with the server. Offline, a first read waits without failing: that is said as an error too. */
export const readState = ({ data, isError, isPaused, isFetching, refetch }: Read<unknown>) => ({
  status: data
    ? ("success" as const)
    : isError || isPaused
      ? ("error" as const)
      : ("pending" as const),
  retrying: isFetching,
  retry: () => void refetch(),
});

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
 * The items of `data` the open design can take, each in the colours a click gives it (`assignColours`), so what the
 * customer sees is what they get. With no print method chosen, or in one ink, nothing is left out. `replacing`: a new
 * background takes over from the old one, whose colours are then free.
 */
export function useLibraryOffer<T extends { groupId: string; colours: Hex[] }>(
  data: { groups: ArtworkGroup[]; items: T[] } | undefined,
  replacing: "none" | "background",
): LibraryOffer<T> {
  const { editor, template, printConfig } = useStudio();
  const document = useEditorState((s) => s.document);
  const activeSurface = useEditorState((s) => s.activeSurface);
  return useMemo(() => {
    const inOneInk = document.oneInk !== undefined;
    const ctx = colourContext({ editor, template, printConfig }, replacing, {
      document: designInColour(document),
      activeSurface,
    });
    const choices = new Map<string, LibraryChoice<T>[]>();
    let hidden = 0;
    for (const item of data?.items ?? []) {
      const colors = fitsLimit(item.colours, ctx) ? assignColours(item.colours, ctx) : null;
      if (!colors && !inOneInk) hidden++;
      else
        choices.set(item.groupId, [
          ...(choices.get(item.groupId) ?? []),
          { item, colors: colors ?? item.colours },
        ]);
    }
    const { print } = ctx;
    const background = document.surfaces[activeSurface]?.background;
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
      ground: replacing === "none" && background?.kind === "color" ? background.color : undefined,
    };
  }, [editor, template, printConfig, document, activeSurface, replacing, data]);
}
