import { describe, expect, it } from "vitest";

import { formatPhone } from "./phone";

describe("formatPhone", () => {
  it("writes a mobile number in the national form, grouped 4-3-3", () => {
    expect(formatPhone("+84911111110")).toBe("0911 111 110");
    expect(formatPhone("84911111110")).toBe("0911 111 110");
    expect(formatPhone("0911111110")).toBe("0911 111 110");
    expect(formatPhone("0911-111.110")).toBe("0911 111 110");
  });

  it("writes a landline by its area code", () => {
    expect(formatPhone("02438251234")).toBe("024 3825 1234");
    expect(formatPhone("+842838251234")).toBe("028 3825 1234");
    expect(formatPhone("02513822123")).toBe("0251 382 2123");
  });

  it("leaves anything it does not recognise as it came", () => {
    expect(formatPhone("+6591234567")).toBe("+6591234567");
    expect(formatPhone("1900 1234")).toBe("1900 1234");
  });
});
