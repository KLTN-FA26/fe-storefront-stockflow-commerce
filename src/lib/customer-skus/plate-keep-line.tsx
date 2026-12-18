"use client";

import { PlateKeepNote } from "@/components/storefront/plate-keep-note";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { usePlateKeep } from "./queries";

/**
 * The plate keep day of one line's SKU, read on its own: order and quote lines share it. Gated by
 * `catalog-storefront:READ`; while loading, on 204 and on a failed read it shows nothing (a note, never
 * a blocker on the page).
 */
export function PlateKeepLine({
  sku,
  className,
}: {
  sku: string | null | undefined;
  className?: string;
}) {
  const allowed = useHasPermission(PERM.catalogStorefront);
  const { data } = usePlateKeep(sku, allowed);
  if (!allowed) return null;
  return <PlateKeepNote keepUntil={data?.keepUntil} {...(className ? { className } : {})} />;
}
