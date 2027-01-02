"use client";

import { useMemo, type ReactNode } from "react";

import { GoodsPhotosProvider } from "@/components/storefront/desk/goods-photos";

import { photoOfGoods } from "../goods-photos";
import { useWholeCatalog } from "../queries";

/** Gives every `GoodsPicture` under it the catalogue's photographs. Only for signed-in pages: the catalogue is theirs. */
export function CatalogPhotos({ children }: { children: ReactNode }) {
  const { data, isPending } = useWholeCatalog(undefined);
  const photos = useMemo(
    () => ({
      pending: isPending,
      photoOf: (said: readonly (string | null | undefined)[]) =>
        photoOfGoods(data?.items ?? [], said),
    }),
    [data, isPending],
  );
  return <GoodsPhotosProvider value={photos}>{children}</GoodsPhotosProvider>;
}
