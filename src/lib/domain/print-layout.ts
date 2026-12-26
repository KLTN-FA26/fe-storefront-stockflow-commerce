// What a print layout is called to the customer, wherever a design or an order line says how it is printed.

const LAYOUTS: Readonly<Record<string, string>> = {
  ONE_SIDE: "Một mặt",
  TWO_SIDES: "Hai mặt",
  FULL_WRAP: "Quấn quanh thân",
};

/** A box is told by the faces that print, as on the BE's papers: "Một mặt" would not say that it is the lid. */
const BOX_LAYOUTS: Readonly<Record<string, string>> = {
  ONE_SIDE: "Mặt nắp",
  TWO_SIDES: "Mặt nắp và mặt trước",
  FULL_WRAP: "Cả sáu mặt",
};

/** `modelKind`: the kind of product printed on, as its template or the BE says it; left out where nobody does. */
export function printLayoutName(layout: string, modelKind?: string | null): string {
  const box = modelKind === "parametric-box" ? BOX_LAYOUTS[layout] : undefined;
  return box ?? LAYOUTS[layout] ?? layout;
}
