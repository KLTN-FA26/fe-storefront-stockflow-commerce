import { SessionGuard } from "@/features/auth/components/session-guard";
import { CatalogPhotos } from "@/features/catalog";

import { GoongMapKey } from "@/components/shared/GoongMapKey";
import { StorefrontShell } from "@/components/storefront/storefront-shell";

import type { ReactNode } from "react";

/**
 * The customer's account area (`/account/*`): the storefront header over their own pages, with no footer. Its own group
 * beside `(storefront)` only to drop the footer; same session guard.
 */
export default function AccountGroupLayout({ children }: { children: ReactNode }) {
  return (
    <StorefrontShell footer={false}>
      <SessionGuard>
        <CatalogPhotos>
          <GoongMapKey>{children}</GoongMapKey>
        </CatalogPhotos>
      </SessionGuard>
    </StorefrontShell>
  );
}
