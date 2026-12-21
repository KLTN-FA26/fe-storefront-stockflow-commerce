import { describe, expect, it } from "vitest";

import { MOCK_PRINT_FACTS } from "@/lib/api/mock-site-info";

import { printFactsDtoSchema, sellerProfileDtoSchema } from "../schemas";
import { contactRows, legalRows, methodRows, minimumRows, optionRows } from "../selectors";

describe("seller profile", () => {
  it("reads a blank, null or missing field as not set", () => {
    const profile = sellerProfileDtoSchema.parse({
      name: "  Công ty A ",
      taxCode: " ",
      phone: null,
    });
    expect(profile.name).toBe("Công ty A");
    expect(profile.taxCode).toBeNull();
    expect(profile.phone).toBeNull();
    expect(profile.hotline).toBeNull();
  });

  it("shows only the rows that are set, and no legal row without a name", () => {
    const profile = sellerProfileDtoSchema.parse({
      name: "Công ty A",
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
    expect(legalRows({ ...profile, name: null })).toEqual([]);
  });
});

describe("print facts", () => {
  const facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);

  it("leaves out a method that declares neither a minimum nor a lead time", () => {
    const declared = printFactsDtoSchema.parse({
      ...MOCK_PRINT_FACTS,
      methods: [
        ...MOCK_PRINT_FACTS.methods,
        { code: "X", name: "Khác", minOrderQuantity: null, leadTimeDays: null },
      ],
    });
    expect(minimumRows(declared).map((row) => row.code)).not.toContain("X");
    expect(minimumRows(declared)[0]).toEqual({
      code: "SCREEN",
      name: "In lụa",
      quantity: "Từ 1.000 cái",
      days: "5 ngày làm việc",
    });
  });

  it("names each method's tone and minimums, and empty when nothing came", () => {
    const screen = methodRows(facts).find((row) => row.code === "SCREEN");
    expect(screen).toMatchObject({
      tone: "Mảng màu đặc",
      line: "0,35 mm",
      text: "8 pt",
      whiteInk: "Có",
    });
    expect(methodRows(undefined)).toEqual([]);
    expect(optionRows(undefined)).toEqual([]);
  });

  it("gives each product type the layouts it prints in per method", () => {
    const kraftCup = optionRows(facts).find((row) => row.code === "CUP_KRAFT");
    expect(kraftCup?.layouts.SCREEN).toBe("Một mặt");
    expect(kraftCup?.layouts.DRY_OFFSET).toBeUndefined();
  });
});
