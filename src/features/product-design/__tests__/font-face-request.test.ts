import { describe, expect, it } from "vitest";

import { faceOf } from "../components/studio/use-font-status";

const FONTS = {
  "be-vietnam-pro": {
    label: "Be Vietnam Pro",
    // what next/font returns: the real face, then a fallback built on local("Arial")
    family: "'Be Vietnam Pro', 'Be Vietnam Pro Fallback'",
    bold: true,
    italic: true,
  },
};

describe("faceOf — the face the studio waits for", () => {
  it("asks for the real face only, so a missing Arial fallback cannot fail the font", () => {
    const face = faceOf(FONTS, "be-vietnam-pro", { bold: true, italic: false });
    expect(face?.css).toBe("700 16px 'Be Vietnam Pro'");
    expect(face?.css).not.toContain("Fallback");
  });

  it("keeps a single family as it is, and knows no unknown code", () => {
    const single = { lobster: { label: "Lobster", family: "Lobster", bold: false, italic: false } };
    expect(faceOf(single, "lobster", { bold: false, italic: false })?.css).toBe(
      '400 16px "Lobster"',
    );
    expect(faceOf(single, "pacifico", { bold: false, italic: false })).toBeUndefined();
  });
});
