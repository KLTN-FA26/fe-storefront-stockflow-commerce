"use client";

import { createContext, useContext } from "react";

/** The catalogue's own photographs, for goods whose design has no picture. */
export interface GoodsPhotos {
  /** The catalogue is still being read. */
  pending: boolean;
  photoOf: (said: readonly (string | null | undefined)[]) => string | undefined;
}

const GoodsPhotosContext = createContext<GoodsPhotos>({
  pending: false,
  photoOf: () => undefined,
});

export const GoodsPhotosProvider = GoodsPhotosContext.Provider;
export const useGoodsPhotos = () => useContext(GoodsPhotosContext);
