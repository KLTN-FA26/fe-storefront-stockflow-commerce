import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { legalProfileSchema } from "../api";
import { LegalDetails } from "./legal-details";

describe("LegalDetails (SF-UX-40)", () => {
  it("shows the legal identity read only, and a way to ask us for a change", () => {
    render(
      <LegalDetails
        profile={legalProfileSchema.parse({
          legalName: "Công ty TNHH Nhà Mình",
          taxCode: "0399990001",
          registeredAddress: "12 Nguyễn Huệ, Phường Bến Nghé, TP. Hồ Chí Minh",
          representativeName: "Nguyễn Thị Khách",
          representativeTitle: "Giám đốc",
          invoiceEmail: "hoadon@nhaminh.vn",
          bankAccountNumber: null,
        })}
      />,
    );

    const details = screen.getByRole("region", { name: "Thông tin pháp lý" });
    expect(screen.getByText("Mã số thuế").nextElementSibling).toHaveTextContent("0399990001");
    expect(screen.getByText("Địa chỉ đăng ký").nextElementSibling).toHaveTextContent(
      "12 Nguyễn Huệ, Phường Bến Nghé, TP. Hồ Chí Minh",
    );
    expect(screen.getByText("Người đại diện").nextElementSibling).toHaveTextContent(
      "Nguyễn Thị Khách",
    );
    expect(screen.getByText("Email nhận hóa đơn")).toBeInTheDocument();
    // A field the BE left empty is not shown as a blank row.
    expect(screen.queryByText("Tài khoản ngân hàng")).not.toBeInTheDocument();
    expect(details.querySelector("input")).toBeNull();
    expect(screen.getByRole("link", { name: "nhắn cho chúng tôi" })).toHaveAttribute(
      "href",
      "/chat/new",
    );
  });

  it("is left out when the profile holds nothing but the name", () => {
    const { container } = render(
      <LegalDetails profile={legalProfileSchema.parse({ legalName: "Công ty TNHH Nhà Mình" })} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
