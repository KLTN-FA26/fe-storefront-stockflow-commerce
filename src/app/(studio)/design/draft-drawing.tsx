"use client";

import { DraftPictures } from "@/features/product-design/components/design-picture";

import type { DrawDesign } from "@/features/product-design/draft-pictures";
import type { ReactNode } from "react";

/** The studio's renderer and its fonts come with the first design to draw, not with the page. */
const draw: DrawDesign = async (reads, designId, signal) => {
  const [{ renderDesign3D }, { STUDIO_FONTS }] = await Promise.all([
    import("@/features/product-design/components/design-3d-render"),
    import("./fonts"),
  ]);
  return renderDesign3D(reads, designId, STUDIO_FONTS, signal);
};

/** Around the pages that show designs not sent for review yet: the page knows the studio's fonts, the feature does not. */
export function DraftDrawing({ children }: { children: ReactNode }) {
  return <DraftPictures draw={draw}>{children}</DraftPictures>;
}
