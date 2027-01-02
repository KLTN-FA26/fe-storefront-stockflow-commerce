import { DeskFrame } from "@/components/storefront/desk/desk-frame";

import { CatalogActions } from "./catalog-actions";

import type { ReactNode } from "react";

/** The catalogue, its search and each of its goods lie on white paper (owner, 02/01/2027). */
export default function CatalogLayout({ children }: { children: ReactNode }) {
  return (
    <DeskFrame>
      <div
        data-full=""
        data-sheet=""
        className="bg-bg-surface text-ink-primary min-h-[calc(100dvh-var(--header-h))]"
      >
        <CatalogActions>{children}</CatalogActions>
      </div>
    </DeskFrame>
  );
}
