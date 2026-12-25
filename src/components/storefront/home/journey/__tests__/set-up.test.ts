import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ready } from "../gate";
import { setUpFilm } from "../set-up";

/** jsdom has no WebGL: every film ends as stacked screens here, and when it asked for its surface tells when it began. */
const surface = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
let calmer = false;

beforeEach(() => {
  calmer = false;
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: calmer }));
  surface.mockClear();
  ready.set(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

/** The page as its opening script leaves it: laid out for the film, not moving yet. */
function page(opening: "" | "further" = "") {
  document.body.innerHTML = `
    <section data-live="true" data-opening="${opening}"><div><canvas data-film-canvas></canvas></div></section>`;
  const host = document.querySelector("section")!;
  const runs = vi.fn();
  const film = setUpFilm(host, {
    cup: document.createElement("div"),
    sheet: document.createElement("canvas"),
    ink: () => "",
    runs,
  });
  return { host, runs, film };
}

describe("setting the film up", () => {
  it("waits until the cup is seen on the opening screen", async () => {
    const { film } = page();
    await vi.advanceTimersByTimeAsync(1000);
    expect(surface).not.toHaveBeenCalled();
    film.shown();
    await vi.advanceTimersByTimeAsync(100);
    expect(surface).toHaveBeenCalledTimes(1);
  });

  it("begins with the first turn of the wheel, and without a cup after a while", async () => {
    page();
    window.dispatchEvent(new Event("wheel"));
    await vi.advanceTimersByTimeAsync(0);
    expect(surface).toHaveBeenCalledTimes(1);
    page();
    await vi.advanceTimersByTimeAsync(3000);
    expect(surface).toHaveBeenCalledTimes(2);
  });

  it("does not wait on a page that opens further down", async () => {
    page("further");
    await vi.advanceTimersByTimeAsync(0);
    expect(surface).toHaveBeenCalledTimes(1);
  });

  it("stacks the screens where there is no WebGL, and only then lets the page glide", async () => {
    const { host, runs, film } = page();
    const glides = vi.fn();
    const unheard = ready.watch(glides);
    expect(ready.now()).toBe(false);
    film.shown();
    await vi.advanceTimersByTimeAsync(100);
    expect(host.dataset).toMatchObject({ live: "false" });
    expect(host.dataset.opening).toBeUndefined();
    expect(runs).toHaveBeenLastCalledWith(null);
    expect(glides).toHaveBeenCalledTimes(1);
    expect(ready.now()).toBe(true);
    unheard();
  });

  it("starts none for a visitor who asked for less motion", async () => {
    calmer = true;
    const { host, runs } = page();
    expect(host.dataset.live).toBe("false");
    expect(runs).toHaveBeenCalledWith(null);
    await vi.advanceTimersByTimeAsync(4000);
    expect(surface).not.toHaveBeenCalled();
  });

  it("leaves a page alone that has been left before it began", async () => {
    const { runs, film } = page();
    film.shown();
    film.end();
    await vi.advanceTimersByTimeAsync(4000);
    expect(surface).not.toHaveBeenCalled();
    expect(runs).not.toHaveBeenCalled();
  });
});
