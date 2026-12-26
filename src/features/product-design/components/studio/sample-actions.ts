import {
  imagesOf,
  inksOfElement,
  originalAssetId,
  releaseInks,
  removeElement,
  updateElement,
  type DesignDocument,
} from "../../engine";
import { cellsOf } from "../../samples/cells";
import type { PaletteId } from "../../samples/palettes";
import type { SampleLogo, SampleWords } from "../../samples/pieces";
import { contentOf, isBlank, isLaidAlike } from "../../samples/same-design";
import type { Sample } from "../../samples/samples";
import { isLogo, saidAnew } from "../../samples/words-on-design";
import { isTooLarge } from "./add-drawing";
import { replacementPatch } from "./image-actions";
import { inkOfNewPicture } from "./one-ink-actions";
import { dressed, fetchedFor, productNow, type SampleServices } from "./sample-dressing";
import {
  keep,
  sampleOn,
  type LaidSample,
  type SamplesState,
  type SamplesStore,
} from "./samples-store";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import type { StudioServices } from "./studio-context";

// A sample on the design. Until the customer changes something by hand, the design is the sample with their words:
// a new name, logo or palette lays it anew, so it always fits. After that it is theirs, and only the words in it
// are changed.

/** Kept of the samples laid: as far back as anyone goes. */
const LAID_KEPT = 30;

const remember = (store: SamplesStore, laid: LaidSample): void =>
  store.setState((state) => ({ laid: [laid, ...state.laid].slice(0, LAID_KEPT) }));

/**
 * Turns the design into `sample` with the customer's words, as one undo step. What they have drawn themselves only goes
 * on their yes (`mayReplace`): without it the sample waits for one (`asks`).
 */
export async function laySample(
  services: SampleServices & Pick<StudioServices, "announce">,
  store: SamplesStore,
  sample: Sample,
  { mayReplace = false }: { mayReplace?: boolean } = {},
): Promise<void> {
  const { editor, announce } = services;
  const isKept = () => {
    const { document: doc } = editor.store.getState();
    if (mayReplace || isBlank(doc) || sampleOn(store.getState(), doc)) return false;
    store.setState({ asks: sample });
    return true;
  };
  store.setState({ wanted: null, asks: null, problem: null });
  if (isKept()) return;
  store.setState({ wanted: sample });
  const art = await fetchedFor(sample, services);
  // Another one was pressed meanwhile.
  if (store.getState().wanted !== sample) return;
  store.setState({ wanted: null, problem: art ? null : "unread" });

  // Something may have been drawn while the sample was on its way.
  if (!art || editor.store.getState().readOnly || isKept()) return;
  const { document: before, activeSurface } = editor.store.getState();
  const { words, palette, looks } = store.getState();
  const next = dressed(services, before, { sample, art }, { words, palette });
  // The product is printed another way by now, one this sample is not made for.
  if (next === before) return;
  if (isTooLarge(next)) {
    store.setState({ problem: "too-large" });
    return;
  }
  looks.set(next, { words, palette });
  editor.apply(() => next);
  remember(store, { sample, art, content: contentOf(next) });
  // A face the sample leaves empty says nothing: the customer is shown the one that is looked at first.
  const [first] = cellsOf(productNow(services));
  const open = next.surfaces[activeSurface];
  const isEmpty = !open || (open.background.kind === "none" && open.elements.length === 0);
  if (first && isEmpty) editor.setActiveSurface(first.code);
  announce(STUDIO_ANNOUNCEMENTS.sampleLaid(sample.name));
}

/**
 * `after` with its images as far read and made as they are in `before`, each as the customer has set it there: typing a
 * name makes no new picture of the logo.
 */
function withImagesOf(before: DesignDocument, after: DesignDocument): DesignDocument {
  const known = imagesOf(before);
  const met = new Map<string, number>();
  let next = after;
  for (const { code, element: el } of imagesOf(after)) {
    const id = originalAssetId(el);
    const same = known.filter(
      ({ element }) =>
        originalAssetId(element) === id && element.oneInk?.color === el.oneInk?.color,
    );
    // Laid anew, the pieces have other ids, but lie in the same order.
    const place = `${code} ${id}`;
    const nth = met.get(place) ?? 0;
    met.set(place, nth + 1);
    const was =
      same.find(({ element }) => element.id === el.id) ??
      same.filter((one) => one.code === code)[nth] ??
      same[0];
    if (!was) continue;
    const { assetId, naturalWidthPx, naturalHeightPx, tone, inks, oneInk } = was.element;
    const read = { assetId, naturalWidthPx, naturalHeightPx, tone, inks, oneInk };
    next = updateElement(next, code, el.id, read);
  }
  return next;
}

/** `made` with what the images of `doc` have by now, and known to be in the words and the palette of now. */
function lookingAs(
  { looks, words, palette }: SamplesState,
  doc: DesignDocument,
  made: DesignDocument,
): DesignDocument {
  const next = withImagesOf(doc, made);
  looks.set(next, { words, palette });
  return next;
}

/**
 * The sample on `doc` laid anew with the words and the palette of now, for the way the product is printed now; null
 * where the customer has changed it, or where it cannot be printed that way.
 */
function laidAnew(
  services: SampleServices,
  state: SamplesState,
  doc: DesignDocument,
): { next: DesignDocument; laid: LaidSample } | null {
  const on = sampleOn(state, doc);
  const made = on ? dressed(services, doc, on, state) : doc;
  if (!on || made === doc) return null;
  const next = lookingAs(state, doc, made);
  return { next, laid: { ...on, content: contentOf(next) } };
}

/**
 * Lays the sample on the design again (`laidAnew`); `otherwise` is done where that cannot be. All that is done with one
 * `gestureId` is one undo step, and `otherwise` starts from the design that step began with.
 */
function layAgain(
  services: SampleServices,
  store: SamplesStore,
  {
    gestureId,
    otherwise,
  }: { gestureId?: string; otherwise?: (doc: DesignDocument) => DesignDocument } = {},
): void {
  const { editor } = services;
  const state = store.getState();
  const { document: doc, readOnly } = editor.store.getState();
  if (readOnly) return;
  const step = gestureId === undefined ? {} : { gestureId };
  const anew = laidAnew(services, state, doc);
  if (!anew) {
    if (otherwise)
      editor.apply((start) => lookingAs(state, doc, otherwise(start)), {
        ...step,
        fromStart: true,
      });
    return;
  }
  editor.apply(() => anew.next, step);
  remember(store, anew.laid);
}

/**
 * The product is printed another way now, or the design in another number of inks: a sample nobody has changed is laid
 * for that one, any other design stays. It follows from what the customer chose and is no undo step of its own.
 */
export function refitSample(services: SampleServices, store: SamplesStore): void {
  const { editor } = services;
  const { document: doc, readOnly } = editor.store.getState();
  const anew = readOnly ? null : laidAnew(services, store.getState(), doc);
  // After a step back it is there already as it was laid for that way.
  if (!anew || isLaidAlike(anew.laid.content, contentOf(doc))) return;
  editor.derive(() => anew.next);
  remember(store, anew.laid);
}

/** Another logo where a sample put the old one, as large as fits in its place; none there when there is none now. */
function withLogo(
  doc: DesignDocument,
  logo: SampleLogo | null,
  services: Pick<SampleServices, "images">,
): DesignDocument {
  const released: string[] = [];
  let next = doc;
  for (const { code, element } of imagesOf(doc)) {
    if (!isLogo(element)) continue;
    released.push(...inksOfElement(element));
    if (!logo) {
      next = removeElement(next, code, element.id);
      continue;
    }
    const patch = {
      ...replacementPatch(element, logo),
      ...inkOfNewPicture(services, logo)(element),
    };
    next = updateElement(next, code, element.id, patch);
  }
  return releaseInks(next, released);
}

/** The customer's name, small line or logo is another one now: in the fields, on the thumbnails and on the design. */
export function sayOnSample(
  services: SampleServices,
  store: SamplesStore,
  words: Partial<SampleWords>,
): void {
  store.setState((state) => ({ words: { ...state.words, ...words } }));
  keep(store.getState());
  const { editor, fonts, measure } = services;
  const { option } = productNow(services);
  const { logo } = words;
  layAgain(services, store, {
    // All the typing in one field is one undo step; a logo is one of its own.
    ...(logo === undefined ? { gestureId: `sample-${Object.keys(words).join("-")}` } : {}),
    otherwise: (doc) => {
      const next = logo === undefined ? doc : withLogo(doc, logo, services);
      return saidAnew(next, words, { fonts, measure, option });
    },
  });
  // Also where nothing on the design says them yet.
  const { words: now, palette, looks } = store.getState();
  looks.set(editor.store.getState().document, { words: now, palette });
}

/** Other colours for the samples, and for the one on the design while nothing on it was changed by hand. */
export function dressSamples(
  services: SampleServices,
  store: SamplesStore,
  palette: PaletteId,
): void {
  store.setState({ palette });
  keep(store.getState());
  layAgain(services, store);
}
