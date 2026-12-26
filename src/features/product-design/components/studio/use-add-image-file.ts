"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { describeDesignError } from "../../errors";
import { useSaveImageToLibrary } from "../../library-mutations";
import type { DesignAsset } from "../../types";
import type { PrintAreaCode, SurfacePoint } from "../../engine";
import { placeImage } from "./image-actions";
import { useStudio } from "./studio-context";
import { haveProxy } from "./use-asset-images";
import { UPLOAD_MESSAGES, useAssetPicker } from "./use-asset-upload";

/** A point of the design: a print area and where on it. */
export type DesignPoint = SurfacePoint & { code: PrintAreaCode };

/**
 * Puts a picture file on the design: stores it, places it on the open face (or at `at`, on that face, whichever is open
 * by then) and copies it into the project's library, where the customer finds it again for the other designs.
 */
export function useAddImageFile() {
  const services = useStudio();
  const client = useQueryClient();
  const { design, editor, images } = services;
  const { pick, busy, error, fail } = useAssetPicker();
  const project = design.project;
  // shortcut: UI only (2026-12-04) - an upload is stored for the design, then copied into the project's library so
  // every design of the project can use it; the BE could take it into the library at once.
  const toLibrary = useSaveImageToLibrary(project?.id ?? "");
  const [refusal, setRefusal] = useState<string | null>(null);

  /** Takes the last message away: another image is on its way. */
  const forget = useCallback(() => {
    fail(null);
    setRefusal(null);
  }, [fail]);

  const place = async (asset: DesignAsset, at?: DesignPoint) => {
    const { activeSurface, document } = editor.store.getState();
    // How it starts in one ink is read from the picture, once: it has to be here by then.
    if (document.oneInk) await haveProxy({ client, designId: design.id, images }, asset.assetId);
    editor.setActiveSurface(at?.code ?? activeSurface);
    if (!placeImage(services, asset, at)) fail(UPLOAD_MESSAGES.noRoom);
  };
  /** Stores the file with the design and in the project's library; `put` gets it as soon as the design has it. */
  const store = async (file: File, put: (asset: DesignAsset) => void) => {
    setRefusal(null);
    const asset = await pick(file);
    if (!asset) return;
    put(asset);
    if (!project) return;
    // The image is on the design already: a full or closed library only says so, it undoes nothing.
    toLibrary.mutate(
      { designId: design.id, assetId: asset.assetId },
      { onError: (failure) => setRefusal(describeDesignError(failure)) },
    );
  };
  const add = (file: File, at?: DesignPoint) => store(file, (asset) => void place(asset, at));
  return {
    add,
    store,
    place,
    busy,
    /** Why the last image is not on the design. */
    error,
    /** Why the last file, though on the design, is not in the project's library. */
    notInLibrary: refusal && `Ảnh đã đặt vào bản này nhưng chưa vào thư viện dự án: ${refusal}`,
    forget,
  };
}
