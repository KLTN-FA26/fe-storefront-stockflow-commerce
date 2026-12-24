"use client";

import type { ArtworkKind } from "../../schemas-artwork";
import { ArtworkThumb } from "./artwork-thumb";
import { LibraryGallery } from "./library-gallery";
import { useArtworkLibrary, type ArtworkChoice } from "./use-artwork-library";

/** The drawings of the design library in a tool panel: backgrounds, or elements. */
export function ArtworkGallery({
  kind,
  onPick,
  selectedKey,
  disabled = false,
}: {
  kind: ArtworkKind;
  onPick: (choice: ArtworkChoice) => void;
  /** The drawing in use, where one at a time is (a background). */
  selectedKey?: string | undefined;
  disabled?: boolean;
}) {
  const { groups, reason, ground, status, retry, retrying } = useArtworkLibrary(kind);
  return (
    <LibraryGallery
      layout="drawing"
      {...{ groups, status, retry, retrying, onPick, disabled }}
      notes={reason ? [reason] : []}
      isChosen={selectedKey === undefined ? undefined : (item) => item.key === selectedKey}
      thumb={({ item, colors }) => (
        <ArtworkThumb item={item} colors={colors} ground={ground} tile={kind === "BACKGROUND"} />
      )}
    />
  );
}
