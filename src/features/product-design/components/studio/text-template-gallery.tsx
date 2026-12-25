"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { textTemplatesQuery } from "../../queries";
import type { TextTemplate } from "../../schemas-text-template";
import { LibraryGallery } from "./library-gallery";
import { useStudio } from "./studio-context";
import { allowedFonts } from "./text-actions";
import { TextTemplateThumb } from "./text-template-thumb";
import { faceOf, facesKey, useFaceStates } from "./use-font-status";
import { readState, useLibraryOffer, type LibraryChoice } from "./use-library-offer";

/** The templates whose fonts the studio has and this product may be printed in, and how many are left out. */
function useUsableTemplates() {
  const { template, fonts, servedFontCodes } = useStudio();
  const query = useQuery(textTemplatesQuery);
  const { data } = query;
  const usable = useMemo(() => {
    const codes = new Set(allowedFonts(template, fonts, servedFontCodes).map(({ code }) => code));
    return (
      data && {
        groups: data.groups,
        items: data.items.filter(({ parts }) => parts.every((part) => codes.has(part.fontCode))),
      }
    );
  }, [data, template, fonts, servedFontCodes]);
  return { usable, unusable: (data?.items.length ?? 0) - (usable?.items.length ?? 0), query };
}

/**
 * The text templates of the design library in the Chữ tool (docs 12 §4.13), each in the colours a click gives it. A
 * template waits for its fonts before it is drawn and picked: placed sooner, its texts would be spaced for another font.
 */
export function TextTemplateGallery({
  onPick,
  disabled,
}: {
  onPick: (choice: LibraryChoice<TextTemplate>) => void;
  disabled: boolean;
}) {
  const { fonts } = useStudio();
  const { usable, unusable, query } = useUsableTemplates();
  const { groups, reason, ground } = useLibraryOffer(usable, "none");
  const facesOf = ({ parts }: TextTemplate) =>
    parts.flatMap((part) => faceOf(fonts, part.fontCode, part) ?? []);
  const { status } = useFaceStates(
    facesKey(groups.flatMap(({ items }) => items.flatMap(({ item }) => facesOf(item)))),
  );
  return (
    <LibraryGallery
      layout="text"
      heading="h4"
      {...{ groups, onPick, disabled }}
      {...readState(query)}
      notes={[
        ...(reason ? [reason] : []),
        ...(unusable > 0
          ? [`Đã ẩn ${unusable} mẫu vì dùng phông chữ mà sản phẩm này không có`]
          : []),
      ]}
      isBusy={({ parts }) =>
        parts.some(({ fontCode }) => (status[fontCode] ?? "ready") === "loading")
      }
      thumb={({ item, colors }) => (
        <TextTemplateThumb item={item} colors={colors} ground={ground} />
      )}
    />
  );
}
