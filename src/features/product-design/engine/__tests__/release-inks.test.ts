import { describe, expect, it } from "vitest";

import { migrateDocument } from "../document/factory";
import { releaseInks } from "../document/inks";
import type { DesignDocument } from "../document/schema";
import { imageEl, textEl } from "./fixtures";

// When an element goes (removed, or an image replaced), the inks it alone used go with it - in the same step, so an
// undo brings both back. An ink the customer named or referenced (a Pantone) stays: they listed it on purpose.

const doc = (elements: unknown[], inks: Record<string, unknown>[]): DesignDocument =>
  migrateDocument({
    schemaVersion: 2,
    templateCode: "STD",
    sku: "LYDEMO-8OZ",
    print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks },
    surfaces: { BODY: { background: { kind: "none" }, elements } },
  });
const hexes = (d: DesignDocument) => d.print?.inks.map((ink) => ink.hex);

describe("releaseInks", () => {
  it("drops the inks no element still uses", () => {
    const d = doc([], [{ hex: "#C2ABBD" }, { hex: "#6B4272" }]);
    expect(hexes(releaseInks(d, ["#C2ABBD", "#6B4272"]))).toEqual([]);
  });

  it("keeps an ink another element still uses: a text colour, another image's ink, a hidden element's", () => {
    const d = doc(
      [
        textEl("t", { color: "#6B4272" }),
        imageEl("i2", { tone: "flat", inks: ["#C2ABBD"], hidden: true }),
      ],
      [{ hex: "#C2ABBD" }, { hex: "#6B4272" }, { hex: "#111111" }],
    );
    expect(hexes(releaseInks(d, ["#C2ABBD", "#6B4272", "#111111"]))).toEqual([
      "#C2ABBD",
      "#6B4272",
    ]);
  });

  it("keeps an ink the customer named or gave a reference, and one not asked about", () => {
    const d = doc(
      [],
      [
        { hex: "#C2ABBD", name: "Tím logo" },
        { hex: "#6B4272", ref: "PMS 2593 C" },
        { hex: "#000000" },
      ],
    );
    expect(hexes(releaseInks(d, ["#C2ABBD", "#6B4272"]))).toEqual([
      "#C2ABBD",
      "#6B4272",
      "#000000",
    ]);
  });

  it("is the same document when nothing goes, or on a v1 document", () => {
    const d = doc([textEl("t", { color: "#6B4272" })], [{ hex: "#6B4272" }]);
    expect(releaseInks(d, ["#6B4272"])).toBe(d);
    const v1 = migrateDocument({
      schemaVersion: 1,
      templateCode: "STD",
      sku: "LYDEMO-8OZ",
      surfaces: { BODY: { background: { kind: "none" }, elements: [] } },
    });
    expect(releaseInks(v1, ["#6B4272"])).toBe(v1);
  });
});
