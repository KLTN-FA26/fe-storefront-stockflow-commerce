import { DeskFrame } from "@/components/storefront/desk/desk-frame";

import { CatalogActions } from "./catalog-actions";

import type { ReactNode } from "react";

export default function CatalogLayout({ children }: { children: ReactNode }) {
  return (
    <DeskFrame>
      <CatalogActions>{children}</CatalogActions>
    </DeskFrame>
  );
}
