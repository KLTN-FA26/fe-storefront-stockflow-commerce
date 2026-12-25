"use client";

import { IntentLink } from "@/components/storefront/intent-link";
import { STORE_ROUTES } from "@/constants";
import { productAnchor, type ProductCode } from "@/content/pages/products";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import type { ReactNode } from "react";

/**
 * Where a product leads: a customer to its sizes in the catalogue, from where a design begins; a visitor, who cannot
 * open that, to its own place on the page. The pointer turns the product anywhere over it.
 */
export function ProductWay({
  code,
  className,
  children,
}: {
  code: ProductCode;
  className?: string;
  children: ReactNode;
}) {
  const anchor = productAnchor(code);
  return (
    <IntentLink
      data-turns=""
      href={useSignedIn() ? STORE_ROUTES.catalog.kind(anchor) : `#${anchor}`}
      className={className}
    >
      {children}
    </IntentLink>
  );
}
