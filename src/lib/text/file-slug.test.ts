import { describe, expect, it } from "vitest";

import { fileSlug } from "./file-slug";

describe("fileSlug", () => {
  it("leaves only the letters, digits and hyphens every system takes in a file name", () => {
    expect(fileSlug("Hộp bánh Tết – cỡ M")).toBe("hop-banh-tet-co-m");
    expect(fileSlug("  ĐƯỜNG / đen: 500 ml  ")).toBe("duong-den-500-ml");
    expect(fileSlug("***")).toBe("");
  });

  it("keeps a long name short, without a hyphen left at its end", () => {
    const slug = fileSlug(`${"a".repeat(59)} b`);
    expect(slug).toBe("a".repeat(59));
  });
});
