import { describe, expect, it } from "vitest";

import { readSort, SORT_OPTIONS, toApiSort } from "../sorts";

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

  it("names the default by what it does: the best match first", () => {
    expect(SORT_OPTIONS[0]).toEqual({ value: "default", label: "Phù hợp nhất" });
  });
});
