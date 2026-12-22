import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Unbroken, withUnits } from "../unbroken";

describe("Unbroken", () => {
  it("keeps a two-syllable word on one line and the text as it was", () => {
    const { container } = render(<Unbroken text="Bảo vệ dữ liệu cá nhân" />);
    expect(container.textContent).toBe("Bảo vệ dữ liệu cá nhân");
    expect(container.querySelector("span")?.textContent).toBe("dữ liệu");
  });
});

describe("withUnits", () => {
  it("ties a figure to its unit only", () => {
    expect(withUnits("Trong 7 ngày, tối đa 50 MB; bước 2 rồi 3 ngàyx")).toBe(
      "Trong 7\u00a0ngày, tối đa 50\u00a0MB; bước 2 rồi 3 ngàyx",
    );
  });
});
