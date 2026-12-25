import { describe, expect, it } from "vitest";

import { brandOf } from "../company-brand";

describe("brandOf: what is printed on the cup for a registered name", () => {
  it.each([
    ["Công ty TNHH Cà Phê Sáng", "Cà Phê Sáng"],
    ["CÔNG TY CỔ PHẦN THƯƠNG MẠI - DỊCH VỤ TRÀ SƯƠNG", "TRÀ SƯƠNG"],
    ["Công ty TNHH Một Thành Viên Sản xuất & Thương mại Gió Lành", "Gió Lành"],
    ["cty tnhh mtv xnk Mây Chiều", "Mây Chiều"],
    ["Cong ty co phan dau tu va phat trien Hoa Nang", "Hoa Nang"],
    ["CTCP Đồi Thông", "Đồi Thông"],
    ["Hộ kinh doanh Quán Cô Ba", "Quán Cô Ba"],
    ["  Cà Phê Sáng  ", "Cà Phê Sáng"],
  ])("%s is %s", (company, brand) => expect(brandOf(company)).toBe(brand));

  it("knows the name however its marks are typed", () => {
    expect(brandOf("Công ty TNHH Trà Sương".normalize("NFD"))).toBe("Trà Sương");
  });

  it("leaves words alone that only begin like a legal form", () => {
    expect(brandOf("Vani Coffee")).toBe("Vani Coffee");
    expect(brandOf("Công ty TNHH Cpanel")).toBe("Cpanel");
  });

  it("is empty while nothing but the form is typed, so the cup keeps the name it has", () => {
    for (const typed of ["", "   ", "Công ty", "Công ty TNHH", "Công ty cổ phần thương mại"])
      expect(brandOf(typed)).toBe("");
  });

  it("ends a long name at a whole word", () => {
    const brand = brandOf("Công ty TNHH Cà Phê Rang Xay Nguyên Chất Cao Nguyên Lâm Viên");
    expect(brand).toBe("Cà Phê Rang Xay Nguyên Chất Cao");
  });
});
