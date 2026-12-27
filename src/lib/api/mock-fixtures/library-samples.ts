import file from "./library-samples.json";

/**
 * The first thirty samples, as the BE's `V20270427000110__design_library_samples_seed.sql` puts them into the library (docs 12
 * §4.13): `GET /design-library-samples/studio`.
 */
export const MOCK_SAMPLES = { items: file.items };

/** The outlines of one drawing of a sample; null for one no sample has. */
export async function sampleDrawingOf(key: string): Promise<object | null> {
  const name = new Map(Object.entries(file.files)).get(key);
  if (!name) return null;
  const { default: drawing } = (await import(`./sample-art/${name}.json`)) as { default: object };
  return drawing;
}
