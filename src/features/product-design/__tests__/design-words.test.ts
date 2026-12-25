import { describe, expect, it } from "vitest";

import {
  designSmallPrint,
  designStateName,
  printLine,
  productLine,
} from "../components/design-words";
import { approvedDto, design, returnedDto } from "./fixtures";

// What a design's tile, its row in a dialog and its line on the slip say of it.

const print = {
  methodCode: "SCREEN",
  methodName: "In lụa",
  layout: "ONE_SIDE",
  countedColours: 2,
  maxColours: 4,
  overLimitPolicy: null,
  confirmed: null,
};

describe("designStateName", () => {
  it.each([
    ["DRAFT", "Bản nháp"],
    ["SALES_REVIEW", "Nhân viên kinh doanh đang xem"],
    ["PENDING_REVIEW", "Đang duyệt kỹ thuật"],
    ["APPROVED", "Đã duyệt"],
  ])("names %s in the customer's words", (status, name) => {
    expect(designStateName(design({ status }))).toBe(name);
  });

  it("calls a draft that came back what it is", () => {
    expect(designStateName(design(returnedDto()))).toBe("Cần sửa");
  });
});

describe("productLine", () => {
  const line = (title: string, sku: string, label: string) =>
    productLine(design({ product: { slug: "x", title }, variant: { sku, label } }));

  it("adds the variant to the product, unless the name says it already", () => {
    expect(line("Ly nhựa PET", "CUP-PET-500ML", "Trong 500ml")).toBe("Ly nhựa PET Trong 500ml");
    expect(line("Ly nhựa PET", "CUP-PET-500ML", "Ly nhựa PET - 500ml")).toBe("Ly nhựa PET 500ml");
    expect(line("Ly nhựa PET 500ml", "CUP-PET-500ML", "500ml")).toBe("Ly nhựa PET 500ml");
  });

  it("shows no code for a variant without a name", () => {
    expect(line("Ly giấy 2 lớp 12oz", "CUP-PAPER-12OZ-WHT", "CUP-PAPER-12OZ-WHT")).toBe(
      "Ly giấy 2 lớp 12oz",
    );
  });
});

describe("printLine", () => {
  it("says the method, the sides and the colours as chosen", () => {
    expect(printLine(design({ print }))).toBe("In lụa một mặt, 2 màu");
    expect(printLine(design({ print: { ...print, countedColours: null } }))).toBe("In lụa một mặt");
  });

  it("says what was confirmed once it was approved", () => {
    const confirmed = {
      methodName: "In offset",
      layout: "TWO_SIDES",
      colourCount: 3,
      plateCount: 6,
      overLimitReason: null,
    };
    expect(printLine(design(approvedDto({ print: { ...print, confirmed } })))).toBe(
      "In offset hai mặt, 3 màu",
    );
  });

  it("says nothing before a method is chosen", () => {
    expect(printLine(design())).toBeNull();
  });
});

describe("designSmallPrint", () => {
  it("dates a draft by its last save, one with us by its sending", () => {
    expect(designSmallPrint(design())).toBe("Lưu 02/11/2026 15:00");
    expect(
      designSmallPrint(design({ status: "PENDING_REVIEW", submittedAt: "2026-11-04T08:00:00Z" })),
    ).toBe("Gửi 04/11/2026 15:00");
  });

  it("gives an approved one its own code, once it has one", () => {
    expect(designSmallPrint(design(approvedDto({ customerSku: "NM-LY-12" })))).toBe(
      "Mã hàng NM-LY-12",
    );
    expect(designSmallPrint(design(approvedDto()))).toBeNull();
  });
});
