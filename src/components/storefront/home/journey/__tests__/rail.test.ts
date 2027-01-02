import { afterEach, describe, expect, it, vi } from "vitest";

import type { Parts } from "../parts";
import { mountRail } from "../rail";
import { placeAt } from "../reel";

const one = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** The products with the words beside them, and the film at the moment `at`. */
function goods() {
  document.body.innerHTML = `
    <div id="hero"></div>
    <ol id="rail"><li><button>Giao hàng</button></li></ol>
    <div id="goods">
      <div data-copy="row"><button id="product">Ly giấy trắng</button></div>
      <div data-copy="shelf"><button id="layout">Một mặt</button></div>
    </div>`;
  const film = { at: 0 };
  const goTo = vi.fn();
  const rail = mountRail(
    {
      rail: one("#rail"),
      railFill: document.createElement("i"),
      hero: one("#hero"),
      goods: one("#goods"),
      told: null,
      all: (selector: string, from: ParentNode = document) =>
        Array.from(from.querySelectorAll<HTMLElement>(selector)),
    } as unknown as Parts,
    { goTo, now: () => film.at },
  );
  return { film, goTo, rail };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the names at the film's foot, before the first stage", () => {
  it("are out of the pointer's way as long as nobody sees them", () => {
    const { rail } = goods();
    rail.show(0);
    expect(one("#rail").style.pointerEvents).toBe("none");
    rail.show(placeAt("design").arrives);
    expect(one("#rail").style.pointerEvents).toBe("");
  });

  it("are seen at once when the keyboard comes to one, and bring their first scene", () => {
    const { goTo, rail } = goods();
    one("#rail button").focus();
    expect(one("#rail").style.opacity).toBe("1");
    expect(goTo).toHaveBeenLastCalledWith("design");
    rail.show(0);
    expect(one("#rail").style.pointerEvents).toBe("");
  });
});
