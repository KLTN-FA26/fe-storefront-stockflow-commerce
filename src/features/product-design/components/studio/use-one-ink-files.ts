"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";

import {
  asPlaced,
  placedDpi,
  type CustomizationTemplate,
  type EditorController,
  type ImageCache,
  type SurfaceSet,
} from "../../engine";
import { useUploadAsset } from "../../mutations";
import { uploadKey } from "../../upload-key";
import { makeOneInkFile } from "./one-ink-maker";
import { OneInkFiles, type MakeFile } from "./one-ink-files";
import { downloadAsset } from "./use-asset-images";

/** An image made smaller keeps this many times the product's least resolution, where it sits. */
const KEPT_DPI = 2;

/** The files of the design's images in one ink, made and stored while the studio is open and may change it. */
export function useOneInkFiles({
  designId,
  editor,
  template,
  surfaces,
  images,
  readOnly,
}: {
  designId: string;
  editor: EditorController;
  template: CustomizationTemplate;
  surfaces: SurfaceSet;
  images: ImageCache;
  readOnly: boolean;
}): OneInkFiles {
  const client = useQueryClient();
  const { mutateAsync: store } = useUploadAsset(designId);
  const [files] = useState(() => new OneInkFiles(editor));

  const make = useCallback<MakeFile>(
    async ({ oneInk, code, element }, signal) => {
      const stored = await downloadAsset(client, designId, oneInk.source.assetId, signal);
      const dpi = placedDpi(asPlaced(element), surfaces.byCode[code]);
      const { file, widthPx, heightPx } = await makeOneInkFile(stored, element.name, oneInk, {
        leastScale: (KEPT_DPI * template.minDpi) / dpi,
        signal,
      });
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { assetId } = await store({
        file,
        name: file.name,
        idempotencyKey: await uploadKey(bytes, file.name, file.type),
      });
      // Drawn at once; when it cannot be decoded here, `useAssetImages` fetches the stored file.
      await images.load(assetId, file, "proxy").catch(() => undefined);
      return { assetId, widthPx, heightPx };
    },
    [client, designId, images, store, surfaces, template],
  );

  useEffect(() => (readOnly ? undefined : files.follow(make)), [files, make, readOnly]);
  // Back online, what failed is worth another try.
  useEffect(() => {
    const retry = () => files.retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [files]);
  return files;
}
