import { z } from "zod";

import { printAreaCodeSchema, type PrintAreaCode } from "../template/schema";

// The six drawn-by-code patterns (dots, stripes...) were replaced by the design library (docs 12 §4.13). A design saved
// with one still opens: the pattern is read as no background and the studio says so. Nothing writes one any more.

const legacyHex = z.string().regex(/^#[0-9a-f]{6}$/i);

export const legacyPatternSchema = z.object({
  kind: z.literal("pattern"),
  patternId: z.enum(["dots", "stripes", "checker", "waves", "grid", "chevron"]),
  colors: z.tuple([legacyHex, legacyHex]),
  scale: z.number(),
  rotationDeg: z.number(),
});
export type LegacyPattern = z.infer<typeof legacyPatternSchema>;

export const isLegacyPattern = <T extends { kind: string }>(
  background: T | LegacyPattern,
): background is LegacyPattern => "patternId" in background;

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** The print areas of a document as stored, before it is parsed, whose background is a removed pattern. */
export function legacyPatternAreas(raw: unknown): PrintAreaCode[] {
  return Object.entries(record(record(raw).surfaces)).flatMap(([key, surface]) => {
    const code = printAreaCodeSchema.safeParse(key);
    const background = legacyPatternSchema.safeParse(record(surface).background);
    return code.success && background.success ? [code.data] : [];
  });
}
