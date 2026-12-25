import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_NAME, INKS, NAME_MAX } from "../cup-demo-artwork";

const KEY = "stockflow.tried-print";
const SAMPLE = { name: DEFAULT_NAME, ink: INKS[0]!.name };
const OTHER = INKS[1]!;
const root = document.documentElement;
const worn = () => root.style.getPropertyValue("--tried-ink");
const kept = () => JSON.parse(sessionStorage.getItem(KEY) ?? "null") as unknown;

/** The module as on a page loaded anew: it knows what this tab has kept and nothing else. */
const open = async (stored?: unknown) => {
  vi.resetModules();
  if (stored !== undefined) sessionStorage.setItem(KEY, JSON.stringify(stored));
  return import("../tried-print");
};

beforeEach(() => {
  sessionStorage.clear();
  root.style.cssText = "";
  delete root.dataset.tried;
});

describe("what the visitor tries", () => {
  it("is the site's own sample until then", async () => {
    const { triedPrint, isOwn } = await open();
    expect(triedPrint()).toEqual(SAMPLE);
    expect(isOwn(triedPrint())).toBe(false);
  });

  it("is worn by the page and kept for the next one", async () => {
    const { tryPrint } = await open();
    tryPrint({ name: "Cà Phê Sáng", ink: OTHER.name });
    expect(worn()).toBe(OTHER.colour);
    expect(root.style.getPropertyValue("--tried-second")).toBe(OTHER.second);
    tryPrint({ product: "CUP_PET", layout: "TWO_SIDES", quantity: 5000 });
    const next = await open();
    expect(next.triedPrint()).toEqual({
      name: "Cà Phê Sáng",
      ink: OTHER.name,
      product: "CUP_PET",
      layout: "TWO_SIDES",
      quantity: 5000,
    });
    expect(next.isOwn(next.triedPrint())).toBe(true);
  });

  it("is worn from the first component on that shows it", async () => {
    const { useTriedPrint } = await open({ name: "An", ink: OTHER.name });
    expect(worn()).toBe("");
    const { result } = renderHook(() => useTriedPrint());
    expect(result.current.name).toBe("An");
    expect(worn()).toBe(OTHER.colour);
  });
});

describe("what an earlier visit has kept", () => {
  it("is read as it was written before products were kept too", async () => {
    const { triedPrint } = await open({ name: "Trà Ngọc", ink: OTHER.name });
    const { product, layout, quantity, ...rest } = triedPrint();
    expect(rest).toEqual({ name: "Trà Ngọc", ink: OTHER.name });
    expect([product, layout, quantity]).toEqual([undefined, undefined, undefined]);
  });

  it("is taken no further than it is known", async () => {
    const { triedPrint } = await open({
      name: "A".repeat(40),
      ink: OTHER.name,
      product: "toString",
      layout: "DIAGONAL",
      quantity: 7,
    });
    expect(triedPrint()).toEqual({ name: "A".repeat(NAME_MAX), ink: OTHER.name });
  });

  it.each([
    ["an ink that is gone", { name: "An", ink: "Vàng" }],
    ["no print at all", 12],
    ["", null],
  ])("is nothing where it holds %s", async (_, stored) => {
    expect((await open(stored)).triedPrint()).toEqual(SAMPLE);
  });

  it("is nothing where it cannot be read", async () => {
    sessionStorage.setItem(KEY, "not json");
    expect((await open()).triedPrint()).toEqual(SAMPLE);
  });
});

describe("having it forgotten", () => {
  it("leaves nothing in the browser and shows the sample again, at once", async () => {
    const { forget, tryPrint, useTriedPrint } = await open();
    const { result } = renderHook(() => useTriedPrint());
    act(() =>
      tryPrint({
        name: "An",
        ink: OTHER.name,
        product: "CUP_PP",
        layout: "ONE_SIDE",
        quantity: 10000,
      }),
    );
    root.dataset.tried = "own";
    expect(result.current.product).toBe("CUP_PP");
    act(() => forget());
    expect(result.current).toEqual(SAMPLE);
    expect(kept()).toBeNull();
    // Nothing on the root: the page's own sample may be in another ink.
    expect(worn()).toBe("");
    expect(root.dataset.tried).toBeUndefined();
    expect((await open()).triedPrint()).toEqual(SAMPLE);
  });
});
