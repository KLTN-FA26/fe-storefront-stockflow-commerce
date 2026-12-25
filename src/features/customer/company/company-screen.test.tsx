import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { CompanyScreen } from "./company-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/account",
  useRouter: () => ({ push: vi.fn() }),
}));

const LEGAL = "/customers/me/legal-profile";
const profile = {
  customerId: "CUS-0010",
  userId: "USER-CUS-0010",
  fullName: "Nguyễn Hoài Nam",
  email: "nam.nguyen@example.vn",
  phone: "+84908111222",
  status: "ACTIVE",
  version: 3,
  createdAt: "2026-01-10T02:00:00Z",
};

/** The BE with this answer for the legal profile; what the page asks besides, but the contact details, is not there. */
function backend(legal: () => Promise<{ data: unknown }>) {
  return vi.spyOn(api, "get").mockImplementation(async (url) => {
    if (url === LEGAL) return legal();
    if (url === "/customers/me") return { data: profile };
    throw new ApiError(404, "NOT_FOUND", "No static resource");
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("CompanyScreen", () => {
  it("bears the company's legal name, with its details and how it is reached", async () => {
    const get = backend(async () => ({
      data: { legalName: "Công ty TNHH Nhà Mình", taxCode: "0399990001" },
    }));
    renderWithProviders(<CompanyScreen />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Công ty TNHH Nhà Mình" }),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(LEGAL, expect.anything());
    expect(screen.getByRole("region", { name: "Thông tin pháp lý" })).toBeInTheDocument();
    expect(await screen.findByText("nam.nguyen@example.vn")).toBeInTheDocument();
  });

  it.each([
    ["starts with the credit of a customer who has one", { creditLimit: 9, availableCredit: 4 }, 0],
    ["leaves the credit after the details of a customer who has none", { exposure: 0 }, 2],
  ])("%s", async (_case, credit, place) => {
    vi.spyOn(api, "get").mockImplementation(async (url) => {
      if (url === LEGAL) return { data: { legalName: "Nhà Mình", taxCode: "0399990001" } };
      if (url === "/customers/me") return { data: profile };
      if (url === "/orders/credit-position/me")
        return {
          data: {
            customerId: "5a1f6f0e-3c36-4e0e-9a43-2b0f0d6a1c33",
            exposure: 5,
            currency: "VND",
            hasOverdue: false,
            overdueAmount: 0,
            ...credit,
          },
        };
      throw new ApiError(404, "NOT_FOUND", "No static resource");
    });
    renderWithProviders(<CompanyScreen />);
    await screen.findByRole("heading", { name: "Công nợ" });
    await screen.findByRole("heading", { name: "Thông tin pháp lý" });
    const names = screen.getAllByRole("heading", { level: 2 }).map((one) => one.textContent);
    expect(names.indexOf("Công nợ")).toBe(place);
    expect(names).toContain("Đề nghị cấp hạn mức");
  });

  it("keeps the place of the legal details while they are read", async () => {
    backend(() => new Promise(() => undefined));
    renderWithProviders(<CompanyScreen />);

    expect(await screen.findByText("nam.nguyen@example.vn")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải thông tin pháp lý" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Thông tin công ty" })).not.toBeInTheDocument();
  });

  it.each([
    ["no profile yet (data: null)", () => Promise.resolve({ data: null })],
    ["404", () => Promise.reject(new ApiError(404, "NOT_FOUND", "none"))],
    [
      "an older BE (400 on 'me')",
      () => Promise.reject(new ApiError(400, "UNSUPPORTED_PARAMETER", "bad")),
    ],
  ])("goes by its plain name and leaves the legal details out for %s", async (_case, legal) => {
    backend(legal);
    renderWithProviders(<CompanyScreen />);

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Thông tin công ty"),
    );
    expect(screen.queryByRole("region", { name: "Thông tin pháp lý" })).not.toBeInTheDocument();
  });
});
