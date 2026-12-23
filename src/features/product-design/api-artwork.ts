import { api } from "@/lib/api/client";

import { withSignal } from "./api-request";
import { artworkListDtoSchema, type ArtworkKind, type ArtworkList } from "./schemas-artwork";

// The design library StockFlow keeps for every customer (docs 12 §4.13). "Artwork" here: `api-library.ts` is the
// library of one project.

/** `GET /design-library-items/studio`: the drawings of one kind the customer may use, with their outlines. */
export async function listArtwork(kind: ArtworkKind, signal?: AbortSignal): Promise<ArtworkList> {
  const { data } = await api.get<unknown>("/design-library-items/studio", {
    params: { kind },
    ...withSignal(signal),
  });
  return artworkListDtoSchema.parse(data);
}
