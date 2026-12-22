import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/** A picture taken away while a page still shows it leaves a broken image, and nothing else says so. */
describe("the pictures of the landing and the public pages", () => {
  it("are all there", () => {
    const named = ["src/components/storefront", "src/content", "src/app"].flatMap((folder) =>
      readdirSync(join(process.cwd(), folder), { recursive: true, encoding: "utf8" })
        .filter((file) => /\.(tsx?|css)$/.test(file))
        .flatMap((file) =>
          Array.from(
            readFileSync(join(process.cwd(), folder, file), "utf8").matchAll(
              /["'`(](\/(?:landing|print)\/[\w./-]+\.(?:webp|glb))["'`)]/g,
            ),
            ([, path]) => path!,
          ),
        ),
    );
    expect(named.length).toBeGreaterThan(20);
    expect(named.filter((path) => !existsSync(join(process.cwd(), "public", path)))).toEqual([]);
  });
});
