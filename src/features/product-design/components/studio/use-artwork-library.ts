"use client";

import { useQuery } from "@tanstack/react-query";

import { artworkQuery } from "../../queries";
import type { ArtworkItem, ArtworkKind } from "../../schemas-artwork";
import { readState, useLibraryOffer, type LibraryChoice } from "./use-library-offer";

/** A drawing the design can take, in the colours it would get. */
export type ArtworkChoice = LibraryChoice<ArtworkItem>;

/** The drawings of `kind` the open design can take. */
export function useArtworkLibrary(kind: ArtworkKind) {
  const query = useQuery(artworkQuery(kind));
  const offer = useLibraryOffer(query.data, kind === "BACKGROUND" ? "background" : "none");
  return { ...offer, ...readState(query) };
}
