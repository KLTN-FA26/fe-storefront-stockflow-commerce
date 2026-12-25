import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const DIRECTORIES = [
  "src/components/storefront/content",
  "src/components/storefront/shell",
  "src/components/storefront/desk",
  "src/features/site-info/components",
];

/**
 * The public pages have nine text sizes (globals.css, "The public pages' type"). A size of its own is allowed only for
 * what is lettered on a drawing: it is counted in the drawing's unit (`--u`, `--sign`).
 */
describe("the public pages' type", () => {
  const files = DIRECTORIES.flatMap((directory) =>
    readdirSync(directory)
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => join(directory, name)),
  );

  it.each(files)("%s uses the scale only", (file) => {
    const sizes = readFileSync(file, "utf8").match(/\btext-(?:\[[^\]]*\]|(?:base|lg|[2-9]?xl)\b)/g);
    const own = (sizes ?? []).filter((size) => !/var\(--(?:u|sign)\)/.test(size));
    expect(own).toEqual([]);
  });
});
