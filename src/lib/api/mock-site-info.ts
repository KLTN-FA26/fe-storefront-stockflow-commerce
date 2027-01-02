/**
 * Mock routes of the public seller profile and print facts (HOP-DONG-API-B §B7: `GET /public/seller`,
 * `GET /public/print-facts`). The seller is the BE local profile's demo company (a made-up tax code); fields the BE
 * leaves blank are left out of the JSON, as `@JsonInclude(NON_NULL)` does. The print facts repeat the configuration
 * the BE seeds (V20270410000200:25-39, 64-82; V20270415000100:34-37), so the mock pages show what a fresh database
 * would. No hotline, Zalo or support e-mail: they are empty by default.
 */
import { registerMockRoute } from "./mock-adapter";

const ok = (data: unknown) => ({ status: 200, data, headers: {} });

export const MOCK_SELLER_PROFILE = {
  legalName: "CÔNG TY TNHH STOCKFLOWCOMMERCE",
  taxCode: "0312345678",
  address: "Số 268 Đường số 7, Phường Tân Tạo, Thành phố Hồ Chí Minh",
  representative: "Trần Quốc An",
  representativeTitle: "Giám đốc",
  phone: "(028) 3765 0000",
};

const CUPS_PAPER = ["CUP_PAPER_WHITE", "CUP_KRAFT"];
const CUPS_PLASTIC = ["CUP_PET", "CUP_PP"];
const BAGS = ["BAG_KRAFT_BROWN", "BAG_KRAFT_WHITE"];
const BOXES = ["BOX_KRAFT_WHITE"];

const offers = (types: string[], layouts: string[], maxColours: number) =>
  types.flatMap((productTypeCode) =>
    layouts.map((layout) => ({ productTypeCode, layout, maxColours })),
  );

const method = (
  code: string,
  name: string,
  maxColours: number,
  whiteInk: boolean,
  minimum: [number | null, number | null],
  methodOffers: ReturnType<typeof offers>,
) => ({
  code,
  name,
  customerNote: null,
  maxColours,
  whiteInk,
  minOrderQuantity: minimum[0],
  leadTimeDays: minimum[1],
  offers: methodOffers,
});

export const MOCK_PRINT_FACTS = {
  productTypes: [
    { code: "CUP_PAPER_WHITE", name: "Ly giấy trắng", shape: "CUP" },
    { code: "CUP_KRAFT", name: "Ly giấy kraft", shape: "CUP" },
    { code: "CUP_PET", name: "Ly nhựa PET", shape: "CUP" },
    { code: "CUP_PP", name: "Ly nhựa PP", shape: "CUP" },
    { code: "BAG_KRAFT_BROWN", name: "Túi kraft nâu", shape: "BAG" },
    { code: "BAG_KRAFT_WHITE", name: "Túi kraft trắng", shape: "BAG" },
    { code: "BOX_KRAFT_WHITE", name: "Hộp giấy trắng", shape: "BOX" },
  ],
  methods: [
    method(
      "SCREEN",
      "In lụa",
      3,
      true,
      [1000, 5],
      [
        ...offers(CUPS_PAPER, ["ONE_SIDE"], 3),
        ...offers(CUPS_PLASTIC, ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"], 3),
        ...offers(BAGS, ["ONE_SIDE", "TWO_SIDES"], 3),
        ...offers(BOXES, ["ONE_SIDE"], 3),
      ],
    ),
    method(
      "DRY_OFFSET",
      "In offset khô",
      6,
      true,
      [10000, 10],
      [...offers(CUPS_PLASTIC, ["TWO_SIDES", "FULL_WRAP"], 6)],
    ),
    method(
      "OFFSET",
      "In offset",
      6,
      false,
      [10000, 10],
      [
        ...offers(CUPS_PAPER, ["FULL_WRAP"], 6),
        ...offers(BAGS, ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"], 6),
        ...offers(BOXES, ["ONE_SIDE", "FULL_WRAP"], 6),
      ],
    ),
    method(
      "FLEXO",
      "In flexo",
      6,
      true,
      [5000, 7],
      [
        ...offers(CUPS_PAPER, ["FULL_WRAP"], 6),
        ...offers(BAGS, ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"], 6),
        ...offers(BOXES, ["ONE_SIDE", "FULL_WRAP"], 6),
      ],
    ),
  ],
};

export function registerSiteInfoMockRoutes(): void {
  registerMockRoute("GET", "/public/seller", () => ok(MOCK_SELLER_PROFILE));
  registerMockRoute("GET", "/public/print-facts", () => ok(MOCK_PRINT_FACTS));
}
