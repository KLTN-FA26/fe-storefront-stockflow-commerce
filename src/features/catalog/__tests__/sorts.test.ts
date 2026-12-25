import { describe, expect, it } from "vitest";

import { readSort, sortOptions, toApiSort } from "../sorts";

describe("the order of a list", () => {
  it("sends nothing for the default, so the BE picks relevance or newest itself", () => {
    expect(toApiSort("default")).toBeUndefined();
    expect(toApiSort("title")).toBe("title");
    expect(toApiSort("newest")).toBe("newest");
  });

  it("reads an address: what it does not know, and an old link's relevance, are the default", () => {
    expect([null, "", "price", "relevance", "newest", "title"].map(readSort)).toEqual([
      "default",
      "default",
      "default",
      "default",
      "newest",
      "title",
    ]);
  });

  it("names the default by what it does where it is: the best match in a search, sizes in the catalogue", () => {
    expect(sortOptions(true)[0]).toEqual({ value: "default", label: "Phù hợp nhất" });
    expect(sortOptions(false)[0]).toEqual({ value: "default", label: "Cỡ nhỏ đến lớn" });
  });
});
