"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { isWebGLAvailable, type PictureExtent, type ProductViewer } from "../../engine";
import { useStudio } from "./studio-context";

/** Sharp enough for the stage at "Vừa khung" on a dense screen; it lies under the drawing, so no more is needed. */
const PICTURE_HEIGHT_PX = 1400;
/** How long the studio waits for the product's 3D file, its download and its reading together (owner decision 2026-12-26). */
export const MODEL_WAIT_MS = 15_000;

/** The bare product, photographed from its 3D model: an object URL and what it shows. */
export type ProductPicture = { url: string; extent: PictureExtent };

type PictureState = {
  picture: ProductPicture | null;
  /** The product's file is still on its way: the studio stays covered. */
  waiting: boolean;
  /** The viewer holds its final model: the file's, or the one built from the template when there is no file. */
  onModel(viewer: ProductViewer): void;
  /** The file could not be used; the viewer keeps the model built from the template. */
  onModelFailed(viewer: ProductViewer): void;
  /** This device cannot show 3D: the studio opens without a picture. */
  onNoViewer(): void;
};

const nothing = () => undefined;
const PictureContext = createContext<PictureState>({
  picture: null,
  waiting: false,
  onModel: nothing,
  onModelFailed: nothing,
  onNoViewer: nothing,
});

export const useProductPicture = () => useContext(PictureContext);

/** Waits until the browser can draw the picture, so it is there when the cover goes. */
async function decoded(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode?.();
}

/**
 * Holds the picture of the product and the wait for its 3D file (owner decision 2026-12-26): a draft whose product has a
 * `.glb` opens once the file is in and photographed; a file that fails, or takes longer than `MODEL_WAIT_MS`, calls
 * `onFailed` and the studio is not opened. Nothing is waited for without a file, without WebGL, or for a design that is
 * only looked at. Once open it stays open: a later reload of the model changes nothing here.
 */
export function ProductPictureProvider({
  onFailed,
  children,
}: {
  onFailed?: (() => void) | undefined;
  children: ReactNode;
}) {
  const { readOnly, printConfig } = useStudio();
  const [opened, setOpened] = useState(
    () => readOnly || printConfig.model3d === null || !isWebGLAvailable(),
  );
  const [picture, setPicture] = useState<ProductPicture | null>(null);
  const taken = useRef(false);
  const alive = useRef(true);
  const waiting = !opened && !readOnly;

  const giveUp = useEffectEvent(() => onFailed?.());
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(giveUp, MODEL_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const url = picture?.url;
  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url);
  }, [url]);

  const onModel = useCallback((viewer: ProductViewer) => {
    // The same product throughout: a viewer built again (another print method) needs no new picture.
    if (taken.current) return;
    taken.current = true;
    const take = async () => {
      const { blob, extent } = await viewer.productPicture(PICTURE_HEIGHT_PX);
      const next = URL.createObjectURL(blob);
      await decoded(next).catch(nothing);
      if (alive.current) setPicture({ url: next, extent });
      else URL.revokeObjectURL(next);
    };
    // Without a picture the studio still works: only the cup behind the frame is missing.
    void take()
      .catch(nothing)
      .finally(() => setOpened(true));
  }, []);
  const onModelFailed = useCallback(
    (viewer: ProductViewer) => {
      if (taken.current) return;
      if (waiting) onFailed?.();
      else onModel(viewer);
    },
    [waiting, onFailed, onModel],
  );
  const onNoViewer = useCallback(() => setOpened(true), []);

  const value = useMemo(
    () => ({ picture, waiting, onModel, onModelFailed, onNoViewer }),
    [picture, waiting, onModel, onModelFailed, onNoViewer],
  );
  return <PictureContext.Provider value={value}>{children}</PictureContext.Provider>;
}
