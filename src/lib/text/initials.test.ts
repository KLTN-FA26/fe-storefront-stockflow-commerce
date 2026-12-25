import { describe, expect, it } from "vitest";

import { initialsOf } from "./initials";

describe("initialsOf", () => {
  it("takes the first letters of the first and the last word", () => {
    expect(initialsOf("Công ty CP Trà Sữa Mây")).toBe("CM");
    expect(initialsOf("Nam")).toBe("N");
    expect(initialsOf("  ")).toBe("");
  });

  it("leaves out a note in brackets at the end", () => {
    expect(initialsOf("Lê Văn Sáng (demo)")).toBe("LS");
  });
});
