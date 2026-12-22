import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { MOCK_PRINT_FACTS } from "@/lib/api/mock-site-info";

import { SITE_INFO_PATHS, getPrintFacts, getSellerProfile } from "../api";
import { printFactsDtoSchema, sellerProfileDtoSchema } from "../schemas";
import {
  contactRows,
  legalRows,
  methodColumns,
  minimumRows,
  optionRows,
  productTypeRows,
} from "../selectors";

afterEach(() => vi.restoreAllMocks());

describe("the two public reads (HOP-DONG-API-B §B7)", () => {
  it("call GET /public/seller and GET /public/print-facts", async () => {
    const get = vi.spyOn(api, "get").mockImplementation(async (url) => ({
      data: url === SITE_INFO_PATHS.seller ? { legalName: "Công ty A" } : MOCK_PRINT_FACTS,
    }));
    await expect(getSellerProfile()).resolves.toMatchObject({ legalName: "Công ty A" });
    await expect(getPrintFacts()).resolves.toMatchObject({ methods: expect.any(Array) });
    expect(get).toHaveBeenCalledWith("/public/seller");
    expect(get).toHaveBeenCalledWith("/public/print-facts");
  });
});

describe("seller profile", () => {
  it("reads a blank, null or missing field as not set", () => {
    const profile = sellerProfileDtoSchema.parse({
      legalName: "  Công ty A ",
      taxCode: " ",
      phone: null,
    });
    expect(profile.legalName).toBe("Công ty A");
    expect(profile.taxCode).toBeNull();
    expect(profile.phone).toBeNull();
    expect(profile.supportHotline).toBeNull();
  });

  it("shows only the rows that are set, and no legal row without a legal name", () => {
    const profile = sellerProfileDtoSchema.parse({
      legalName: "Công ty A",
      taxCode: "0312345678",
      representative: "Nguyễn Văn B",
      representativeTitle: "Giám đốc",
      phone: "(028) 3765 0000",
    });
    expect(legalRows(profile)).toEqual([
      { label: "Mã số thuế", value: "0312345678" },
      { label: "Người đại diện", value: "Nguyễn Văn B, Giám đốc" },
    ]);
    expect(contactRows(profile)).toEqual([
      { label: "Điện thoại", value: "(028) 3765 0000", href: "tel:02837650000" },
    ]);
    expect(legalRows({ ...profile, legalName: null })).toEqual([]);
  });

  it("puts the support channels first and links a website given without its scheme", () => {
    const profile = sellerProfileDtoSchema.parse({
      legalName: "Công ty A",
      phone: "028 1",
      supportHotline: "1900 1234",
      supportZalo: "0901 234 567",
      supportEmail: "hotro@a.vn",
      website: "a.vn",
    });
    expect(contactRows(profile).map((row) => row.label)).toEqual([
      "Hotline",
      "Điện thoại",
      "Zalo",
      "Email hỗ trợ",
      "Website",
    ]);
    expect(contactRows(profile).at(-1)?.href).toBe("https://a.vn/");
  });
});

describe("print facts", () => {
  const facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);

  it("leaves out a method that declares neither a minimum nor a lead time", () => {
    const declared = printFactsDtoSchema.parse({
      ...MOCK_PRINT_FACTS,
      methods: [
        ...MOCK_PRINT_FACTS.methods,
        { code: "X", name: "Khác", minOrderQuantity: null, leadTimeDays: null, offers: [] },
      ],
    });
    expect(minimumRows(declared).map((row) => row.code)).not.toContain("X");
    expect(minimumRows(declared)[0]).toEqual({
      code: "SCREEN",
      name: "In lụa",
      quantity: "Từ 1.000 cái",
      days: "Khoảng 5 ngày",
    });
  });

  it("keeps only the methods asked for, in the configuration's order", () => {
    expect(minimumRows(facts, new Set(["FLEXO", "SCREEN"])).map((row) => row.code)).toEqual([
      "SCREEN",
      "FLEXO",
    ]);
  });

  it("names each method's colours, white ink and note, and is empty when nothing came", () => {
    expect(methodColumns(facts).find((row) => row.code === "OFFSET")).toEqual({
      code: "OFFSET",
      name: "In offset",
      maxColours: 6,
      whiteInk: "Không",
      note: null,
      quantity: "Từ 10.000 cái",
      days: "Khoảng 10 ngày",
    });
    expect(methodColumns(undefined)).toEqual([]);
    expect(optionRows(undefined)).toEqual([]);
    expect(productTypeRows(undefined)).toEqual([]);
  });

  it("gives each product type the layouts it prints in per method, from the offers", () => {
    const kraftCup = optionRows(facts).find((row) => row.code === "CUP_KRAFT");
    expect(kraftCup?.layouts.SCREEN).toBe("Một mặt");
    expect(kraftCup?.layouts.DRY_OFFSET).toBeUndefined();
    const pet = optionRows(facts).find((row) => row.code === "CUP_PET");
    expect(pet?.layouts.SCREEN).toBe("Một mặt, hai mặt, quấn quanh thân");
  });

  it("lists the methods that print each type", () => {
    expect(productTypeRows(facts).find((row) => row.code === "CUP_PET")?.methods).toEqual([
      "In lụa",
      "In offset khô",
    ]);
  });

  it("reads a body without offers or shape", () => {
    const bare = printFactsDtoSchema.parse({
      productTypes: [{ code: "T", name: "Loại" }],
      methods: [{ code: "M", name: "Cách" }],
    });
    expect(bare.methods[0]).toMatchObject({ offers: [], minOrderQuantity: null, whiteInk: null });
    expect(bare.productTypes[0]?.shape).toBeNull();
  });
});
