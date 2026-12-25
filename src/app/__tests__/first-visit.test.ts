import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * What the first visit of a public page downloads, followed in the source the way the bundler follows it. The server's
 * files are walked from the page and what wraps it; every `"use client"` file they reach goes to the browser with all
 * it imports, drawn or not - one re-export in an index is enough to send a library to every visitor, and nothing on
 * the page shows it. What stands behind an `import()` waits until it is asked for.
 */

/** Large, and of no use to somebody who only reads: each belongs behind the `import()` of what needs it. */
const NOT_FOR_A_FIRST_VISIT = [
  "zod",
  "axios",
  "@stomp/stompjs",
  "three",
  "date-fns",
  "lib/api/mock-adapter.ts",
  "lib/mock-data.ts",
];

const SRC = path.resolve("src");
const APP = path.join(SRC, "app");

/** The directive stands before any statement; comments may stand before it. */
const USE_CLIENT = /^(?:\s|\/\/.*|\/\*(?:[^*]|\*(?!\/))*\*\/)*"use client"/;
/** `import … from "x"`, `import "x"`, `export … from "x"`; a type is gone before the bundler sees it. */
const IMPORT = /^(?:import|export)\s+(?!type\b)(?:([^"';]*?)\s+from\s+)?"([^"]+)";/gm;
const onlyTypes = (names = "") => /^\{[^}]*\}$/.test(names) && !/[{,]\s*(?!type\b)\w/.test(names);

const sources = new Map<string, { isClient: boolean; imports: string[] }>();
function sourceOf(file: string) {
  let source = sources.get(file);
  if (!source) {
    const text = readFileSync(file, "utf8");
    source = {
      isClient: USE_CLIENT.test(text),
      imports: [...text.matchAll(IMPORT)].flatMap(([, names, specifier]) =>
        specifier === undefined || onlyTypes(names) ? [] : [specifier],
      ),
    };
    sources.set(file, source);
  }
  return source;
}

/** The file a specifier names; none for a package. */
function fileOf(from: string, specifier: string): string | undefined {
  if (!/^(?:@\/|\.)/.test(specifier)) return undefined;
  const base = specifier.startsWith("@/")
    ? path.join(SRC, specifier.slice(2))
    : path.resolve(path.dirname(from), specifier);
  return [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")].find((file) =>
    existsSync(file),
  );
}

/** All the browser gets for these server files, each with the way it came, nearest first. */
function sentToBrowser(entries: readonly string[]): Map<string, string> {
  const sent = new Map<string, string>();
  const seen = new Set<string>();
  const queue = entries.map((file) => ({ file, inBrowser: false, way: "" }));
  for (const { file, inBrowser, way } of queue) {
    const { isClient, imports } = sourceOf(file);
    const isSent = inBrowser || isClient;
    if (seen.has(`${file} ${isSent}`)) continue;
    seen.add(`${file} ${isSent}`);
    const name = path.relative(SRC, file).replaceAll(path.sep, "/");
    const here = way ? `${name} < ${way}` : name;
    if (isSent && !sent.has(name)) sent.set(name, here);
    for (const specifier of imports) {
      const next = fileOf(file, specifier);
      if (next) queue.push({ file: next, inBrowser: isSent, way: here });
      else if (isSent && !sent.has(specifier)) sent.set(specifier, `${specifier} < ${here}`);
    }
  }
  return sent;
}

const PAGES = [
  { url: "/", folder: "(storefront)", group: "(storefront)" },
  ...readdirSync(path.join(APP, "(site)"), { withFileTypes: true })
    .filter((entry) => existsSync(path.join(APP, "(site)", entry.name, "page.tsx")))
    .map(({ name }) => ({ url: `/${name}`, folder: `(site)/${name}`, group: "(site)" })),
];

describe("the first visit of a public page", () => {
  it("finds the pages", () => {
    expect(PAGES.length).toBeGreaterThan(15);
  });

  it.each(PAGES)("$url downloads nothing large it has no use for", ({ folder, group }) => {
    const sent = sentToBrowser([
      path.join(APP, folder, "page.tsx"),
      path.join(APP, group, "layout.tsx"),
      path.join(APP, "layout.tsx"),
      path.join(APP, "not-found.tsx"),
    ]);
    // The providers wrap every page: without them the walk would have missed the browser's code altogether.
    expect([...sent.keys()]).toContain("providers/app-providers.tsx");
    const large = [...sent].filter(([name]) =>
      NOT_FOR_A_FIRST_VISIT.some((each) => name === each || name.startsWith(`${each}/`)),
    );
    expect(large.map(([, way]) => way)).toEqual([]);
  });
});
