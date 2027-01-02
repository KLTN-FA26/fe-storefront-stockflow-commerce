import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { forget, triedPrint } from "../../tried-print";
import { chooseLayout, chooseProduct, useChoice } from "../choice";
import { shelfProducts } from "../facts";

const PRODUCTS = shelfProducts(null);
const [WHITE, , PET, PP] = PRODUCTS as [(typeof PRODUCTS)[0], ...typeof PRODUCTS];
const show = () => {
  const { result } = renderHook(() => useChoice(PRODUCTS));
  return {
    now: () => result.current,
    layouts: () => PRODUCTS.map(result.current.layoutOf),
  };
};

beforeEach(() => act(() => forget()));

describe("the choice at the film's end", () => {
  it("is the first product, printed all round", () => {
    const { now, layouts } = show();
    expect(now()).toMatchObject({ index: 0, product: WHITE });
    expect(new Set(layouts())).toEqual(new Set(["FULL_WRAP"]));
    expect(triedPrint().product).toBeUndefined();
  });

  it("goes along with the name and the ink", () => {
    const { now } = show();
    act(() => chooseProduct(PET!));
    expect(triedPrint()).toMatchObject({ product: "CUP_PET", layout: "FULL_WRAP" });
    act(() => chooseLayout(PET!, "ONE_SIDE"));
    expect(triedPrint()).toMatchObject({
      product: "CUP_PET",
      layout: "ONE_SIDE",
    });
    expect(now()).toMatchObject({ index: 2 });
  });

  it("leaves every product in the layout it was given, until it is forgotten", () => {
    const { layouts } = show();
    act(() => chooseLayout(WHITE, "ONE_SIDE"));
    act(() => chooseProduct(PP!));
    act(() => chooseLayout(PP!, "TWO_SIDES"));
    act(() => chooseProduct(PET!));
    expect(layouts().slice(0, 4)).toEqual(["ONE_SIDE", "FULL_WRAP", "FULL_WRAP", "TWO_SIDES"]);
    act(() => forget());
    expect(new Set(layouts())).toEqual(new Set(["FULL_WRAP"]));
    act(() => chooseProduct(PET!));
    expect(new Set(layouts())).toEqual(new Set(["FULL_WRAP"]));
  });
});
