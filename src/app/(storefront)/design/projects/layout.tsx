import { DraftDrawing } from "@/app/(studio)/design/draft-drawing";
import { DeskFrame } from "@/components/storefront/desk/desk-frame";

import type { ReactNode } from "react";

export default function DesignProjectsLayout({ children }: { children: ReactNode }) {
  return (
    <DeskFrame>
      <DraftDrawing>{children}</DraftDrawing>
    </DeskFrame>
  );
}
