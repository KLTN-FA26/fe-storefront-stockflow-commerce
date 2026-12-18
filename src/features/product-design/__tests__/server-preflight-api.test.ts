import { describe, expect, it } from "vitest";

import { layoutPreflightSchema } from "../api-preflight";

// FE-02 §A5: `LayoutPreflightResponse` - keys with no value are left out.
describe("LayoutPreflightResponse", () => {
  it("reads the FE-02 example, keys left out included", () => {
    const parsed = layoutPreflightSchema.parse({
      passed: false,
      countedColours: 4,
      colourLimit: 3,
      plates: 4,
      reviewFlags: 0,
      issues: [
        {
          rule: "COLOR_COUNT_EXCEEDED",
          level: "BLOCK",
          message: "…",
          values: { counted: 4, limit: 3 },
        },
        {
          rule: "TEXT_TOO_SMALL",
          level: "NOTE",
          surfaceCode: "BODY",
          elementId: "txt-1",
          message: "…",
        },
      ],
    });
    expect(parsed.issues).toHaveLength(2);
    expect(layoutPreflightSchema.parse({ passed: true }).issues).toEqual([]);
    expect(layoutPreflightSchema.parse({ passed: true }).reviewFlags).toBe(0);
  });
});
