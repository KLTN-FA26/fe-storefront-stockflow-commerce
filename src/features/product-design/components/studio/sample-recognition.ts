import { PALETTES } from "../../samples/palettes";
import { samplesThatFit } from "../../samples/offered";
import { samplesLike } from "../../samples/recognised";
import { contentOf, isLaidAlike } from "../../samples/same-design";
import type { Sample } from "../../samples/samples";
import { wordsOn } from "../../samples/words-on-design";
import { dressed, fetchedFor, productNow, type SampleServices } from "./sample-dressing";
import { sampleOn, type SamplesStore } from "./samples-store";

/**
 * Finds the sample a design was left as on another day, by laying the ones it may be beside it: from then on another
 * logo or other colours change it as they did on the day it was made. One changed by hand is like none of them, nor is
 * one whose sample was hidden or made otherwise since.
 */
export async function recogniseSample(
  services: SampleServices,
  store: SamplesStore,
  samples: readonly Sample[],
): Promise<void> {
  const { document: doc, readOnly } = services.editor.store.getState();
  const { laid: known, palette: last } = store.getState();
  const said = wordsOn(doc);
  // Every sample says something, if only that a name belongs there.
  if (readOnly || Object.keys(said).length === 0 || sampleOn({ laid: known }, doc)) return;
  const words = { name: "", line: "", logo: null, ...said };
  const now = productNow(services);
  // A design in one ink may still lie as it was laid in many colours: not every sample can be printed in one.
  const products = now.isOneInk ? [now, { ...now, isOneInk: false }] : [now];
  const candidates = products.flatMap((product) =>
    samplesLike(doc, samplesThatFit(samples, product)).map((sample) => ({ sample, product })),
  );
  const content = contentOf(doc);
  // On brown paper several palettes are the same dark ink: the customer's last one goes first.
  const palettes = [last, ...PALETTES.map(({ id }) => id).filter((id) => id !== last)];

  for (const { sample, product } of candidates) {
    const art = await fetchedFor(sample, services);
    if (!art) return;
    const palette = palettes.find((id) => {
      const look = { words, palette: id };
      const laid = dressed(services, doc, { sample, art }, look, { product });
      return laid !== doc && isLaidAlike(contentOf(laid), content);
    });
    if (!palette) continue;
    // Whatever the customer has done with the samples meanwhile counts for more.
    const meanwhile = store.getState();
    if (meanwhile.laid !== known || meanwhile.palette !== last) return;
    const { looks } = meanwhile;
    looks.set(doc, { words: looks.get(doc)?.words ?? meanwhile.words, palette });
    store.setState({ laid: [{ sample, art, content }, ...known], palette });
    return;
  }
}
