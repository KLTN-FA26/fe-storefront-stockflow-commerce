"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";

import {
  imagesOf,
  inkTonesOf,
  isMade,
  originalAssetId,
  type DesignDocument,
  type EditorController,
  type ImageCache,
  type ImageElement,
  type IsPinned,
  type PreflightAsset,
} from "../../engine";
import { downloadLinkQuery } from "../../queries";
import type { DesignAsset } from "../../types";
import { within } from "./deadline";
import type { RepaintChannel } from "./studio-context";

type Options = {
  designId: string;
  editor: EditorController;
  /** The design's stored images (P4) by asset id. */
  assets: ReadonlyMap<string, DesignAsset>;
  images: ImageCache;
  repaint: RepaintChannel;
};

/** The ids of the files the document's images print from. */
export const documentAssetIds = (document: DesignDocument): Set<string> =>
  new Set(imagesOf(document).map(({ element }) => element.assetId));

/** The files the studio needs of an image: what it prints from, and what its picture in one ink is made from. */
const filesOf = (el: ImageElement) => [...new Set([el.assetId, originalAssetId(el)])];

/** Every file the studio needs, sorted and space-joined: one string per set, for a selector. */
const assetIdsKey = (document: DesignDocument) =>
  [...new Set(imagesOf(document).flatMap(({ element }) => filesOf(element)))].sort().join(" ");

/** The image elements of the document that need `assetId`. */
const placementsOf = (document: DesignDocument, assetId: string): Set<string> =>
  new Set(
    imagesOf(document).flatMap(({ element }) =>
      filesOf(element).includes(assetId) ? [element.id] : [],
    ),
  );

/** Every image element with each file it needs, `elementId=assetId`, sorted and space-joined, for a selector. */
const placementsKey = (document: DesignDocument) =>
  imagesOf(document)
    .flatMap(({ element }) => filesOf(element).map((assetId) => `${element.id}=${assetId}`))
    .sort()
    .join(" ");

/** Asset id → the image elements that placed it when its load failed. */
type Failures = ReadonlyMap<string, ReadonlySet<string>>;

/**
 * The assets that stay failed: those whose every element now was already there when the load
 * failed. An image placed again (a new element) is tried once more.
 */
function stillFailed(failures: Failures, placements: string): Set<string> {
  const now = new Map<string, Set<string>>();
  for (const pair of placements.split(" ")) {
    const [elementId, assetId] = pair.split("=");
    if (!elementId || !assetId) continue;
    const ids = now.get(assetId) ?? new Set<string>();
    ids.add(elementId);
    now.set(assetId, ids);
  }
  const failed = new Set<string>();
  for (const [assetId, before] of failures) {
    if ([...(now.get(assetId) ?? [])].every((id) => before.has(id))) failed.add(assetId);
  }
  return failed;
}

/**
 * The image cache's pins for the studio: the proxy of every image the editor's document places
 * stays cached whatever the budget, so what is on screen never turns into a placeholder; only
 * images no longer placed (removed, replaced) are evicted.
 */
export const pinDocumentImages =
  (editor: EditorController): IsPinned =>
  (assetId, variant) =>
    variant === "proxy" &&
    imagesOf(editor.store.getState().document).some(({ element }) =>
      filesOf(element).includes(assetId),
    );

/** The surfaces that change when `assetId` arrives: those it is drawn on, itself or as the picture made from it. */
const surfacesShowing = (document: DesignDocument, assetId: string) => [
  ...new Set(
    imagesOf(document).flatMap(({ code, element }) =>
      (isMade(element) ? element.assetId : originalAssetId(element)) === assetId ? [code] : [],
    ),
  ),
];

async function download(url: string, signal?: AbortSignal): Promise<Blob> {
  const response = await (signal ? fetch(url, { signal }) : fetch(url));
  if (!response.ok) throw new Error(`Image download answered ${response.status}`);
  return response.blob();
}

/**
 * The stored file of a design's image: its presigned link (cached like `useDownloadLink`), then the
 * file; a failed download asks for a fresh link once (it may have expired) before giving up. A
 * download stopped by `signal` is not tried again.
 */
export async function downloadAsset(
  client: QueryClient,
  designId: string,
  assetId: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const link = (fresh: boolean) => {
    const query = downloadLinkQuery(designId, assetId);
    return client.fetchQuery(fresh ? { ...query, staleTime: 0 } : query);
  };
  try {
    return await download((await link(false)).url, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    return download((await link(true)).url, signal);
  }
}

/**
 * Puts the screen copy of a stored image into the cache, unless it is there already. Never fails: the studio fetches it
 * again when it draws it, and says when it cannot.
 */
export async function haveProxy(
  { client, designId, images }: { client: QueryClient; designId: string; images: ImageCache },
  assetId: string,
): Promise<void> {
  if (images.get(assetId, "proxy")) return;
  await downloadAsset(client, designId, assetId)
    .then((file) => images.load(assetId, file, "proxy"))
    .catch(() => undefined);
}

/**
 * Without the studio (`loadDesignSession`): loads the proxy of each image `document` places, as
 * `useAssetImages` does, and answers preflight's `assets` once each has loaded or failed. One not
 * loaded within `deadlineMs` is an error too, and its download is stopped; `signal` stops them
 * all. An id the design has no stored image for is left out (preflight reports it).
 */
export async function loadDocumentImages(
  {
    client,
    designId,
    images,
    assets,
  }: {
    client: QueryClient;
    designId: string;
    images: ImageCache;
    assets: ReadonlyMap<string, DesignAsset>;
  },
  document: DesignDocument,
  { deadlineMs, signal }: { deadlineMs: number; signal?: AbortSignal | undefined },
): Promise<Record<string, PreflightAsset>> {
  const status: Record<string, PreflightAsset> = {};
  await Promise.all(
    [...documentAssetIds(document)].map(async (assetId) => {
      const asset = assets.get(assetId);
      if (!asset) return;
      const stop = new AbortController();
      const cancel = () => stop.abort(signal?.reason);
      signal?.addEventListener("abort", cancel, { once: true });
      const load = downloadAsset(client, designId, assetId, stop.signal)
        .then((blob) => images.load(assetId, blob, "proxy"))
        .then(
          () => true,
          () => false,
        );
      const loaded = await within(load, deadlineMs, false);
      signal?.removeEventListener("abort", cancel);
      if (!loaded) stop.abort(); // past the deadline: the download goes no further
      const { contentType, sizeBytes } = asset;
      status[assetId] = {
        contentType,
        sizeBytes,
        status: loaded ? "ready" : "error",
        // black and white only? (a black-only template warns otherwise, kltn-docs 12 §4.3, 2026-12-02)
        inkTones: loaded ? inkTonesOf(images.get(assetId, "proxy")) : null,
      };
    }),
  );
  return status;
}

/**
 * Loads every image the document places into the image cache (proxy variant): its presigned link
 * (cached like `useDownloadLink`), the file, the decode. A failed download asks for a fresh link
 * once (it may have expired); when that fails too, or the file does not decode, the asset is an
 * `error` and stays a placeholder until it is tried again: when the browser is back online, on
 * `retryFailed` (the check panel's "Tải lại ảnh"), or when the image is placed again. Surfaces
 * showing an image are repainted when it arrives. The
 * workspace pins placed images in the cache (`pinDocumentImages`), so a loaded one is never
 * evicted while placed; one placed again after its eviction is fetched again.
 * Returns preflight's `assets` (`status`): an image still loading counts as ready, only a failure is
 * an error, and an id the design has no stored image for is left out (preflight then reports it).
 */
export function useAssetImages({ designId, editor, assets, images, repaint }: Options) {
  const client = useQueryClient();
  const key = useStore(editor.store, (state) => assetIdsKey(state.document));
  const placements = useStore(editor.store, (state) => placementsKey(state.document));
  const [failures, setFailures] = useState<Failures>(() => new Map());
  const failed = useMemo(() => stillFailed(failures, placements), [failures, placements]);
  const loading = useRef(new Set<string>());

  const load = useEffectEvent(async (assetId: string) => {
    // Marked with the elements that place it now: placed again by another, it is tried again.
    const markFailed = () => {
      const placedBy = placementsOf(editor.store.getState().document, assetId);
      setFailures((prev) => new Map(prev).set(assetId, placedBy));
    };
    const markLoaded = () =>
      setFailures((prev) => {
        if (!prev.has(assetId)) return prev;
        const next = new Map(prev);
        next.delete(assetId);
        return next;
      });
    try {
      await images.load(assetId, await downloadAsset(client, designId, assetId), "proxy");
    } catch {
      return markFailed();
    }
    markLoaded();
    repaint.request(surfacesShowing(editor.store.getState().document, assetId));
  });

  // Back online, every failed image is worth another try.
  useEffect(() => {
    const retryAll = () => setFailures(new Map());
    window.addEventListener("online", retryAll);
    return () => window.removeEventListener("online", retryAll);
  }, []);
  const [retryFailed] = useState(() => () => setFailures(new Map()));

  // Whenever the placed images change, fetch those the cache lacks: never loaded, or evicted while
  // no longer placed and now placed again (an undo). A fresh upload put in the cache is not fetched.
  useEffect(() => {
    for (const assetId of key.split(" ")) {
      if (!assetId || loading.current.has(assetId) || failed.has(assetId)) continue;
      if (images.get(assetId, "proxy") !== undefined) continue;
      loading.current.add(assetId);
      void load(assetId).finally(() => loading.current.delete(assetId));
    }
  }, [key, images, failed]);

  const status = useMemo(() => {
    const status: Record<string, PreflightAsset> = {};
    for (const assetId of key.split(" ")) {
      const asset = assets.get(assetId);
      if (!asset) continue;
      status[assetId] = {
        contentType: asset.contentType,
        sizeBytes: asset.sizeBytes,
        status: failed.has(assetId) ? "error" : "ready",
        inkTones: inkTonesOf(images.get(assetId, "proxy")),
      };
    }
    return status;
  }, [key, assets, failed, images]);
  return { status, retryFailed };
}
