import type { SampleDrawing } from "../api-samples";
import { sampleDrawingSchema } from "../schemas-sample";
import type { Art } from "./art";
import type { Ink } from "./palettes";
import type { Zone } from "./words";

// The labels words lie on. They belong to the way a sample is laid out, like the sizes of its words, and not to the
// library: whoever makes a sample chooses round or notched, and each product takes the length that fits it.

export type LabelStyle = "ROUND" | "PLAQUE";

type Label = Omit<Art, "inks"> & { room: Zone; file: () => Promise<{ default: unknown }> };

const LABELS: Readonly<Record<LabelStyle, readonly Label[]>> = {
  ROUND: [
    {
      key: "826297e355b167c95e499263013dd78fd64a4517917337973af531d113ed1542",
      name: "Nhãn tròn",
      ratio: 1,
      room: { width: 0.8, height: 0.8, bulge: 2 },
      file: () => import("./labels/label-round.json"),
    },
    {
      key: "cec60991b211be4da710b2941bca37020a9572fd3e8862c539de6fbba7382a9f",
      name: "Nhãn bầu dục",
      ratio: 0.712,
      room: { width: 0.84, height: 0.57, bulge: 2 },
      file: () => import("./labels/label-oval.json"),
    },
    {
      key: "b9cd3dabb69165a90a0de078a41920f2fe656aaeceeda39e4af90caaf1a595f2",
      name: "Nhãn dài",
      ratio: 0.42,
      room: { width: 0.86, height: 0.32, bulge: 3.4 },
      file: () => import("./labels/label-long.json"),
    },
  ],
  PLAQUE: [
    {
      key: "3cb8c5007759934e3ece52f841ffd4d3e4dd1337c0f9bba04c30f22c6bb2877a",
      name: "Bảng góc lõm",
      ratio: 0.69,
      room: { width: 0.82, height: 0.54, bulge: 5 },
      file: () => import("./labels/plaque.json"),
    },
    {
      key: "0785c100299a390a5e9a09dcc722ef00c95504702e10aad01eb1141a47ef40ce",
      name: "Bảng dài góc lõm",
      ratio: 0.42,
      room: { width: 0.85, height: 0.31, bulge: 5 },
      file: () => import("./labels/plaque-long.json"),
    },
  ],
};

/** The labels of `style`, their paper and their line in `inks`. */
export const labelsOf = (style: LabelStyle, inks: readonly [Ink, Ink]): Art[] =>
  LABELS[style].map(({ file: _file, ...label }) => ({ ...label, inks }));

/** The outlines of the label `key`; null for a drawing that is no label. */
export function readLabel(key: string): Promise<SampleDrawing> | null {
  const label = [...LABELS.ROUND, ...LABELS.PLAQUE].find((one) => one.key === key);
  return label ? label.file().then((file) => sampleDrawingSchema.parse(file.default)) : null;
}
