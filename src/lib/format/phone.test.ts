import { describe, expect, it } from "vitest";

import { formatPhone } from "./phone";

describe("formatPhone", () => {
  it("writes a mobile number in the national form, grouped 4-3-3", () => {
    expect(formatPhone("+84911111110")).toBe("0911 111 110");
    expect(formatPhone("84911111110")).toBe("0911 111 110");
    expect(formatPhone("0911111110")).toBe("0911 111 110");
    expect(formatPhone("0911-111.110")).toBe("0911 111 110");
  });

  it("leaves anything it does not recognise as it came", () => {
    expect(formatPhone("02438251234")).toBe("02438251234");
    expect(formatPhone("1900 1234")).toBe("1900 1234");
  });
});
