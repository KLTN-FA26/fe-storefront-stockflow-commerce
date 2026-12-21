/**
 * Mock routes of the public seller profile and print facts (proposed `/public/seller-profile`, `/public/print-facts`).
 * The seller is the BE dev profile's demo company (application-dev.yml:107-117, a made-up tax code); the print facts
 * repeat the configuration the BE seeds (V20270410000200:25-39, 64-82; V20270415000100:34-37; V20270421000100:54-61),
 * so the mock pages show what a fresh database would. No hotline, Zalo or support e-mail: the system has none.
 */
import { registerMockRoute } from "./mock-adapter";

const ok = (data: unknown) => ({ status: 200, data, headers: {} });

export const MOCK_SELLER_PROFILE = {
  name: "CÔNG TY TNHH STOCKFLOWCOMMERCE",
  taxCode: "0312345678",
  address: "Số 268 Đường số 7, Phường Tân Tạo, Thành phố Hồ Chí Minh",
  representative: "Trần Quốc An",
  representativeTitle: "Giám đốc",
  phone: "(028) 3765 0000",
  email: null,
  website: null,
  hotline: null,
  zalo: null,
  supportEmail: null,
};

const method = (
  code: string,
  name: string,
  maxColours: number,
  whiteInk: boolean,
  toneMode: "SOLID" | "PHOTO",
  lines: [number, number, number, number],
  minimum: [number, number],
) => ({
  code,
  name,
  maxColours,
  whiteInk,
  whiteCounts: whiteInk,
  toneMode,
  minLineMm: lines[0],
  minTextPt: lines[1],
  minReverseLineMm: lines[2],
  minReverseTextPt: lines[3],
  minOrderQuantity: minimum[0],
  leadTimeDays: minimum[1],
});

const CUPS_PAPER = ["CUP_PAPER_WHITE", "CUP_KRAFT"];
const CUPS_PLASTIC = ["CUP_PET", "CUP_PP"];
const BAGS = ["BAG_KRAFT_BROWN", "BAG_KRAFT_WHITE"];

const options = (methodCode: string, types: string[], layouts: string[]) =>
  types.flatMap((productTypeCode) =>
    layouts.map((layout) => ({ productTypeCode, methodCode, layout })),
  );

const KRAFT_NOTE = (what: string) =>
  `Trên ${what}, màu in sẽ tối và trầm hơn; màu trắng hoặc rất nhạt có thể không lên rõ.`;

export const MOCK_PRINT_FACTS = {
  methods: [
    method("SCREEN", "In lụa", 3, true, "SOLID", [0.35, 8, 0.5, 10], [1000, 5]),
    method("DRY_OFFSET", "In offset khô", 6, true, "SOLID", [0.18, 6, 0.25, 8], [10000, 10]),
    method("OFFSET", "In offset", 6, false, "PHOTO", [0.1, 6, 0.15, 7], [10000, 10]),
    method("FLEXO", "In flexo", 6, true, "PHOTO", [0.15, 6, 0.25, 8], [5000, 7]),
  ],
  productTypes: [
    {
      code: "CUP_PAPER_WHITE",
      name: "Ly giấy trắng",
      materials: [{ code: "paper-white", name: "Giấy trắng", customerNote: null }],
    },
    {
      code: "CUP_KRAFT",
      name: "Ly giấy kraft",
      materials: [{ code: "kraft", name: "Giấy kraft", customerNote: KRAFT_NOTE("giấy kraft") }],
    },
    {
      code: "CUP_PET",
      name: "Ly nhựa PET",
      materials: [{ code: "pet-clear", name: "Nhựa PET trong", customerNote: null }],
    },
    {
      code: "CUP_PP",
      name: "Ly nhựa PP",
      materials: [{ code: "pp", name: "Nhựa PP", customerNote: null }],
    },
    {
      code: "BAG_KRAFT_BROWN",
      name: "Túi kraft nâu",
      materials: [
        { code: "kraft-brown", name: "Kraft nâu", customerNote: KRAFT_NOTE("giấy kraft nâu") },
      ],
    },
    {
      code: "BAG_KRAFT_WHITE",
      name: "Túi kraft trắng",
      materials: [{ code: "kraft-white", name: "Kraft trắng", customerNote: null }],
    },
  ],
  options: [
    ...options("SCREEN", CUPS_PLASTIC, ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"]),
    ...options("SCREEN", CUPS_PAPER, ["ONE_SIDE"]),
    ...options("SCREEN", BAGS, ["ONE_SIDE", "TWO_SIDES"]),
    ...options("DRY_OFFSET", CUPS_PLASTIC, ["TWO_SIDES", "FULL_WRAP"]),
    ...options("OFFSET", CUPS_PAPER, ["FULL_WRAP"]),
    ...options("OFFSET", BAGS, ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"]),
    ...options("FLEXO", CUPS_PAPER, ["FULL_WRAP"]),
    ...options("FLEXO", BAGS, ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"]),
  ],
};

export function registerSiteInfoMockRoutes(): void {
  registerMockRoute("GET", "/public/seller-profile", () => ok(MOCK_SELLER_PROFILE));
  registerMockRoute("GET", "/public/print-facts", () => ok(MOCK_PRINT_FACTS));
}
