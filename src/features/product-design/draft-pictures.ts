import { queryOptions, useQueries, type QueryClient } from "@tanstack/react-query";

import { SIGNED_IN_CACHE } from "@/lib/auth/signed-in-storage";

import { designDocumentQuery } from "./queries";
import { isUntouchedDocument } from "./selectors";

import type { Design } from "./types";

// A design gets its picture file only when it is sent for review. Until then, and again once it came back (returned or
// withdrawn) and may be changed, its picture is drawn here, in the browser, from what is saved: nothing is written to the
// server, where a file added to a draft would move its version under an open studio. The browser keeps each picture, so a
// draft is drawn once and not on every visit.

/** A design drawn on its product; `whole` when every image and font it uses had come. */
export type Drawing = { picture: Blob; whole: boolean };

/** Draws a design as it is saved; what it reads for that goes through `reads`. */
export type DrawDesign = (
  reads: QueryClient,
  designId: string,
  signal: AbortSignal,
) => Promise<Drawing>;

/** The picture of a design at `version`: null where nobody has drawn on the design yet. */
type DraftPicture = { version: number; picture: Blob | null };

/** The same on the page: the address of the picture, good until it is let go. */
export type ShownPicture = { version: number; src: string | null };

export const draftPictureKeys = {
  all: ["draft-pictures"] as const,
  /** What this browser shows of the design, whatever version that is. */
  shown: (id: string) => [...draftPictureKeys.all, id] as const,
  drawing: (id: string, version: number) => [...draftPictureKeys.shown(id), version] as const,
};

/** A customer holds at most 50 drafts (`DRAFT_LIMIT`): what is past them is of designs sent or deleted since. */
const KEPT_MAX = 60;
const VERSION_HEADER = "x-design-version";
const addressOf = (designId: string) => `/draft-pictures/${encodeURIComponent(designId)}`;

/** What this browser keeps of the design; null for nothing, or where it keeps nothing at all (a private window). */
async function keptPicture(designId: string): Promise<DraftPicture | null> {
  try {
    const kept = await (await caches.open(SIGNED_IN_CACHE)).match(addressOf(designId));
    if (!kept) return null;
    const picture = await kept.blob();
    return {
      version: Number(kept.headers.get(VERSION_HEADER)),
      picture: picture.size > 0 ? picture : null,
    };
  } catch {
    return null;
  }
}

async function keepPicture(designId: string, { version, picture }: DraftPicture): Promise<void> {
  try {
    const cache = await caches.open(SIGNED_IN_CACHE);
    const headers = { [VERSION_HEADER]: String(version) };
    await cache.put(addressOf(designId), new Response(picture, { headers }));
    const kept = await cache.keys(); // the longest kept first
    await Promise.all(
      kept.slice(0, Math.max(0, kept.length - KEPT_MAX)).map((old) => cache.delete(old)),
    );
  } catch {
    // Full, or closed to us: it is drawn again the next time.
  }
}

const shownOf = ({ version, picture }: DraftPicture): ShownPicture => ({
  version,
  src: picture && URL.createObjectURL(picture),
});

/** As long as the page: nothing but a new drawing changes a picture. */
export const FOR_GOOD = { staleTime: Infinity, gcTime: Infinity, retry: false } as const;

/** The picture this browser last drew of a design; null for none. */
export const keptPictureQuery = (id: string) =>
  queryOptions({
    queryKey: draftPictureKeys.shown(id),
    queryFn: async (): Promise<ShownPicture | null> => {
      const kept = await keptPicture(id);
      return kept && shownOf(kept);
    },
    ...FOR_GOOD,
  });

/** The design's file shows it as it is: it has one, and nothing can have been saved since it was sent. */
export const standsByItsFile = ({ status, previewUrl }: Pick<Design, "status" | "previewUrl">) =>
  previewUrl !== null && status !== "DRAFT";

/** `kept` was drawn from what is saved now. */
export const isCurrent = (kept: ShownPicture | null | undefined, version: number) =>
  kept != null && kept.version >= version;

/**
 * The picture to show of a draft: the drawing of what is saved now; until there is one, the file it was last sent with,
 * which may be newer than a drawing kept from before; else that drawing.
 */
export const pictureOfDraft = (
  kept: ShownPicture | null | undefined,
  { version, previewUrl }: Pick<Design, "version" | "previewUrl">,
): string | null =>
  isCurrent(kept, version) ? (kept?.src ?? null) : (previewUrl ?? kept?.src ?? null);

/** The pictures of the designs that do not stand by their file, by the design's id; nothing is drawn for it. */
export function useKeptPictures(
  designs: readonly Pick<Design, "id" | "status" | "version" | "previewUrl">[],
) {
  const drafts = designs.filter((design) => !standsByItsFile(design));
  const kept = useQueries({ queries: drafts.map(({ id }) => keptPictureQuery(id)) });
  return new Map(
    drafts.map((design, index) => [design.id, pictureOfDraft(kept[index]?.data, design)]),
  );
}

/** Two at a time: each waits for the network most of its time, but takes a WebGL context of its own. */
const lanes: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
let next = 0;

function inTurn<T>(job: () => Promise<T>, signal: AbortSignal): Promise<T> {
  const lane = next++ % lanes.length;
  const turn = lanes[lane]!.then(() => {
    signal.throwIfAborted();
    return job();
  });
  lanes[lane] = turn.catch(() => undefined);
  return turn;
}

/** Draws the design as it is saved now, shows that and keeps it. One nobody has drawn on needs no drawing. */
export async function drawPicture(
  client: QueryClient,
  { draw, reads }: { draw: DrawDesign; reads: QueryClient },
  { id, version: asked }: Pick<Design, "id" | "version">,
  signal: AbortSignal,
): Promise<ShownPicture> {
  const saved = await reads.fetchQuery({ ...designDocumentQuery(id), staleTime: 0 });
  const { picture, whole } = isUntouchedDocument(saved.document)
    ? { picture: null, whole: true }
    : await inTurn(() => draw(reads, id, signal), signal);
  // The list may be older than the last save: the version drawn is the document's, and never one the list is past.
  const drawn = { version: Math.max(saved.version, asked), picture };
  const shown = shownOf(drawn);
  const { queryKey } = keptPictureQuery(id);
  const before = client.getQueryData(queryKey);
  client.setQueryData(queryKey, shown);
  if (before?.src) URL.revokeObjectURL(before.src);
  if (whole) await keepPicture(id, drawn); // else the next visit draws it again
  return shown;
}
