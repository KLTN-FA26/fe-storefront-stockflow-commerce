import { describe, expect, it } from "vitest";

import { emsOf, flush, marginsOf } from "../ems";

describe("emsOf", () => {
  it("measures a letter by its own width, a mark over it by none", () => {
    expect(emsOf("li")).toBeLessThan(emsOf("mw") / 2);
    expect(emsOf("Hủy đơn hàng")).toBeCloseTo(emsOf("Huy đon hang"));
    expect(emsOf("Đ")).toBeCloseTo(emsOf("D"));
  });
});

describe("marginsOf", () => {
  it("knows a stem from a bar and from a round, under any mark", () => {
    expect(marginsOf("Hủy đơn hàng").left).toBeGreaterThan(marginsOf("Quy trình").left);
    expect(marginsOf("Quy trình").left).toBeGreaterThan(marginsOf("Thanh toán").left);
    expect(marginsOf("Điều khoản").left).toBe(0);
    expect(marginsOf("Liên hệ").right).toBe(marginsOf("e").right);
  });

  it("sets a line back by what its first letter keeps free", () => {
    expect(flush("Lỗi")).toEqual({ marginLeft: "-0.08em" });
    expect(flush("")).toEqual({ marginLeft: "0em" });
  });
});
