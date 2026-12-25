import { afterEach, describe, expect, it } from "vitest";

import { INKS } from "@/components/storefront/home/cup-demo-artwork";
import { tryPrint } from "@/components/storefront/home/tried-print";

import { wearScript } from "../wear-tried";

const root = document.documentElement;
const clean = () => {
  root.style.cssText = "";
  delete root.dataset.tried;
};
/** As on a page loaded anew: only what the browser kept is left. */
const load = () => {
  clean();
  new Function(wearScript)();
  return { ink: root.style.getPropertyValue("--tried-ink"), tried: root.dataset.tried };
};

describe("the visitor's ink before the first paint", () => {
  afterEach(() => {
    sessionStorage.clear();
    clean();
  });

  it("leaves the page as the server wrote it for somebody who tried nothing", () => {
    expect(load()).toEqual({ ink: "", tried: undefined });
    sessionStorage.setItem("stockflow.tried-print", "not json");
    expect(load()).toEqual({ ink: "", tried: undefined });
  });

  it("puts on what the home page kept, and says that it is theirs", () => {
    const { name, colour, second } = INKS[1]!;
    tryPrint({ ink: name });
    expect(load()).toEqual({ ink: colour, tried: "own" });
    expect(root.style.getPropertyValue("--tried-second")).toBe(second);
    tryPrint({ ink: INKS[0]!.name, name: "Cà Phê Sáng" });
    expect(load()).toEqual({ ink: INKS[0]!.colour, tried: "own" });
  });

  it("knows the site's own print, however it was typed", () => {
    tryPrint({ ink: INKS[0]!.name, name: "  " });
    expect(load()).toEqual({ ink: "", tried: undefined });
  });
});
