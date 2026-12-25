import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CUP_INKS } from "../../cup-print";
import { inkCalled, INKS } from "../cup-demo-artwork";
import { PageInk, useSampleInk, useShownInk } from "../page-ink";
import { PAGE_INKS } from "../page-inks";
import { forget, tryPrint } from "../tried-print";

const FIRST = INKS[0]!;
const PAGE = inkCalled(PAGE_INKS.payment);
const PICKED = inkCalled("Xanh rêu");

function Inks() {
  return (
    <p>
      {useShownInk()} / {useSampleInk()}
    </p>
  );
}
const seen = () => screen.getByText(/ \/ /).textContent;
const worn = () => getComputedStyle(document.documentElement).getPropertyValue("--tried-ink");

afterEach(() => act(() => forget()));

describe("the ink a page shows its sample in", () => {
  it("is one the cups are printed in", () => {
    const names = [...CUP_INKS.noel, ...CUP_INKS.thuong].map(({ name }) => name);
    expect(names).toEqual(expect.arrayContaining(Object.values(PAGE_INKS)));
  });

  it("is the site's first where the page has none of its own", () => {
    render(<Inks />);
    expect(seen()).toBe(`${FIRST.name} / ${FIRST.name}`);
  });

  it("is the page's own until the visitor tried a print, and theirs from then on", () => {
    render(
      <PageInk of="payment">
        <Inks />
      </PageInk>,
    );
    expect(seen()).toBe(`${PAGE.name} / ${PAGE.name}`);
    expect(worn()).toBe(PAGE.colour);

    act(() => tryPrint({ ink: PICKED.name }));
    expect(seen()).toBe(`${PICKED.name} / ${PAGE.name}`);
    expect(worn()).toBe(PICKED.colour);
  });

  it("gives way to the first ink too, once a name was typed on it", () => {
    render(
      <PageInk of="payment">
        <Inks />
      </PageInk>,
    );
    act(() => tryPrint({ name: "Cà Phê Sáng" }));
    expect(seen()).toBe(`${FIRST.name} / ${PAGE.name}`);
    expect(worn()).toBe(FIRST.colour);
  });

  it("is gone with the page", () => {
    const { unmount } = render(
      <PageInk of="payment">
        <Inks />
      </PageInk>,
    );
    unmount();
    expect(worn()).toBe("");
  });
});
