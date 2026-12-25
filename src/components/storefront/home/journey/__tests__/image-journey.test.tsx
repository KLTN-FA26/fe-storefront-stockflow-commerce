import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ShopNameProvider } from "../../shop-name";
import { ImageJourney } from "../image-journey";

/** The film as the server sends it. */
const served = () => {
  const page = document.createElement("div");
  page.innerHTML = renderToString(
    <ShopNameProvider>
      <ImageJourney>{null}</ImageJourney>
    </ShopNameProvider>,
  );
  return page;
};

describe("the home page's first HTML", () => {
  it("has the browser fetch one picture before all others: the counter it opens on", () => {
    const first = [...served().querySelectorAll("img")].filter(
      (img) => img.getAttribute("fetchpriority") === "high",
    );
    expect(first).toHaveLength(1);
    expect(first[0]!.getAttribute("loading")).toBe("eager");
    expect(first[0]!.closest("[data-scene]")?.getAttribute("data-scene")).toBe("hero");
  });

  it("says everything once, though the film has a screen of its own for the two papers", () => {
    const heads = [...served().querySelectorAll("h1, h2")].map((each) => each.textContent?.trim());
    expect(heads.length).toBeGreaterThan(5);
    expect(new Set(heads).size).toBe(heads.length);
  });

  it("has the printed cup in it as a picture, for as long as nothing is drawn", () => {
    const cup = served().querySelector("[data-cup-layer]")!;
    expect(cup.querySelector("img")?.getAttribute("src")).toMatch(/^\/landing\/cut\/c1-cup-/);
    expect(cup.querySelector("canvas[data-drawn]")).toBeNull();
  });
});
