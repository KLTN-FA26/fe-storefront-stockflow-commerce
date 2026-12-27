"use client";

import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useStore } from "zustand";

import { whenIdle } from "@/lib/when-idle";

import { isWhiteStock } from "../../engine";
import { samplesQuery } from "../../queries";
import type { SampleProduct } from "../../samples/cells";
import { samplesFor } from "../../samples/offered";
import type { PaletteId } from "../../samples/palettes";
import type { SampleWords } from "../../samples/pieces";
import { samplesOf, type Sample } from "../../samples/samples";
import { dressSamples, laySample, refitSample, sayOnSample } from "./sample-actions";
import { printedProduct } from "./sample-dressing";
import { recogniseSample } from "./sample-recognition";
import {
  createSamplesStore,
  follow,
  sampleOn,
  type SamplesState,
  type SamplesStore,
} from "./samples-store";
import { useEditorState, useStudio } from "./studio-context";
import { readState } from "./use-library-offer";

const SamplesContext = createContext<SamplesStore | null>(null);

/** Holds what the samples say and which are on the design, for the panel and for the guide on an empty sheet. */
export function SamplesProvider({ children }: { children: ReactNode }) {
  const { editor } = useStudio();
  const [store] = useState(() => createSamplesStore(editor.store.getState().document));
  useEffect(() => follow(store, editor), [editor, store]);
  useRecognition(store);
  useRefitting(store);
  return <SamplesContext.Provider value={store}>{children}</SamplesContext.Provider>;
}

/** The samples of the library, for every product. */
const useLibrarySamples = () => useQuery({ ...samplesQuery, select: samplesOf });

/** Once a design is there and may be changed, and the samples are too, looks which of them it was left as. */
function useRecognition(store: SamplesStore) {
  const services = useStudio();
  const readOnly = useEditorState((state) => state.readOnly);
  const opened = useStore(store, (state) => state.opened);
  const { data: samples } = useLibrarySamples();
  const isReady = !readOnly && samples !== undefined;
  const recognise = useEffectEvent(() => {
    if (samples) void recogniseSample(services, store, samples);
  });
  useEffect(() => (isReady ? whenIdle(recognise) : undefined), [store, isReady, opened]);
}

/**
 * Lays the sample on the design anew when the customer changes how the product is printed: other faces, other frames,
 * or one ink where that leaves no white for a label.
 */
function useRefitting(store: SamplesStore) {
  const services = useStudio();
  const whiteStock = isWhiteStock(services.template);
  // Not the product: that is read again every few minutes, and is another object each time.
  const printed = useEditorState(({ document: { print, oneInk } }) =>
    [print?.methodCode, print?.layout, oneInk !== undefined && !whiteStock].join(" "),
  );
  const laidFor = useRef(printed);
  const refit = useEffectEvent(() => refitSample(services, store));
  useEffect(() => {
    if (laidFor.current === printed) return;
    laidFor.current = printed;
    refit();
  }, [printed]);
}

export function useSamplesStore(): SamplesStore {
  const store = useContext(SamplesContext);
  if (!store) throw new Error("useSamplesStore must be used inside <SamplesProvider>");
  return store;
}

export const useSamplesState = <T,>(selector: (state: SamplesState) => T): T =>
  useStore(useSamplesStore(), selector);

/** What the customer does with the samples. */
export function useSampleActions() {
  const services = useStudio();
  const store = useSamplesStore();
  return useMemo(
    () => ({
      lay: (sample: Sample, options?: { mayReplace?: boolean }) =>
        laySample(services, store, sample, options),
      say: (words: Partial<SampleWords>) => sayOnSample(services, store, words),
      dress: (palette: PaletteId) => dressSamples(services, store, palette),
    }),
    [services, store],
  );
}

/** The product as it is to be printed; another one when the customer changes how. */
export function useSampleProduct(): SampleProduct {
  const { template, surfaces, printConfig } = useStudio();
  const methodCode = useEditorState((state) => state.document.print?.methodCode);
  const layout = useEditorState((state) => state.document.print?.layout);
  const isOneInk = useEditorState((state) => state.document.oneInk !== undefined);
  return useMemo(() => {
    const choice = methodCode && layout ? { methodCode, layout } : null;
    return printedProduct({ template, surfaces, printConfig }, { choice, isOneInk });
  }, [methodCode, layout, isOneInk, template, surfaces, printConfig]);
}

/** The samples there are for this product, the best first, and how reading them stands (`readState`). */
export function useOfferedSamples() {
  const product = useSampleProduct();
  const onDesign = useSampleOnDesign();
  const query = useLibrarySamples();
  const { data } = query;
  const samples = useMemo(
    () => (data ? samplesFor(data, product, onDesign) : []),
    [data, product, onDesign],
  );
  return { samples, ...readState(query) };
}

/** The id of the sample the design is, as long as nothing on it was changed by hand. */
export function useSampleOnDesign(): string | null {
  const laid = useSamplesState((state) => state.laid);
  // Behind what is drawn: a drag changes the document on every frame.
  const document = useDeferredValue(useEditorState((state) => state.document));
  return useMemo(() => sampleOn({ laid }, document)?.sample.id ?? null, [laid, document]);
}
