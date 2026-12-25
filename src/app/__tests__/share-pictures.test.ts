// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { SITEMAP_PATHS } from "@/constants/site-pages";

const APP = resolve(__dirname, "..");
const PICTURE = "opengraph-image.jpg";

/** The folder a page's picture lies in, by the page's address (a group in brackets is no part of it). */
const pictures = new Map(
  readdirSync(APP, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(PICTURE))
    .map((file) => {
      const folder = dirname(file).split(/[\\/]/);
      const address = folder.filter((part) => part !== "." && !part.startsWith("(")).join("/");
      return [`/${address}`, resolve(APP, dirname(file))];
    }),
);

/** Width and height out of the header of a JPEG. */
function sizeOf(file: Buffer): [number, number] {
  let at = 2;
  while (at < file.length) {
    const marker = file.readUInt16BE(at);
    if (marker >= 0xffc0 && marker <= 0xffc2)
      return [file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)];
    at += 2 + file.readUInt16BE(at + 2);
  }
  return [0, 0];
}

describe("what a shared link shows", () => {
  it.each(SITEMAP_PATHS)("%s has a picture of its own, and words for it", (path) => {
    const folder = pictures.get(path);
    expect(folder).toBeDefined();
    const picture = resolve(folder!, PICTURE);
    expect(sizeOf(readFileSync(picture))).toEqual([1200, 630]);
    // Larger ones are left out by the apps that show them.
    expect(statSync(picture).size).toBeLessThan(300_000);
    expect(readFileSync(resolve(folder!, "opengraph-image.alt.txt"), "utf8").trim()).not.toBe("");
  });
});
