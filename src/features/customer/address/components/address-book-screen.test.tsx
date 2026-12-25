import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { seedMockAddresses } from "@/lib/api/mock-fixtures/customer-addresses";
import { renderWithProviders } from "@/test/render";

import { AddressBookScreen } from "./address-book-screen";

vi.mock("next/navigation", () => ({ usePathname: () => "/account/addresses" }));

const CUSTOMER = "9d1e2f3a-4b5c-4d6e-8f70-1a2b3c4d5e6f";
const BOOK = `/customers/${CUSTOMER}/addresses`;
const [namHcm, haHanoi, namBilling] = seedMockAddresses(CUSTOMER);

/** The BE with this answer for the book. */
function backend(book: () => Promise<{ data: unknown }>) {
  return vi
    .spyOn(api, "get")
    .mockImplementation(async (url) =>
      url === "/customers/me" ? { data: { customerId: CUSTOMER } } : book(),
    );
}
const cards = (kind: string) =>
  within(screen.getByRole("region", { name: kind })).getAllByRole("listitem");

afterEach(() => vi.restoreAllMocks());

describe("AddressBookScreen", () => {
  it("keeps the two kinds apart, each with its default first and named so", async () => {
    // The BE may answer in any order.
    const get = backend(async () => ({ data: [haHanoi, namBilling, namHcm] }));
    renderWithProviders(<AddressBookScreen />);

    await screen.findByRole("region", { name: "Giao hàng" });
    expect(get).toHaveBeenCalledWith(BOOK, expect.anything());
    const [first, second] = cards("Giao hàng");
    expect(within(first!).getByRole("heading")).toHaveTextContent("Nguyễn Hoài Nam");
    expect(within(first!).getByText("Địa chỉ mặc định")).toBeInTheDocument();
    expect(first).toHaveTextContent("Phường Sài Gòn, Thành phố Hồ Chí Minh 700000");
    expect(within(second!).queryByText("Địa chỉ mặc định")).not.toBeInTheDocument();
    expect(cards("Xuất hóa đơn")).toHaveLength(1);

    expect(
      within(second!).getByRole("link", { name: "Sửa địa chỉ của Trần Thu Hà" }),
    ).toHaveAttribute("href", `/account/addresses/${haHanoi!.addressId}/edit`);
    expect(screen.getByRole("link", { name: "Thêm địa chỉ" })).toHaveAttribute(
      "href",
      "/account/addresses/new",
    );
  });

  it("makes another address the default", async () => {
    backend(async () => ({ data: [namHcm, haHanoi] }));
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: haHanoi });
    const patch = vi.spyOn(api, "patch").mockResolvedValue({ data: haHanoi });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: haHanoi });
    renderWithProviders(<AddressBookScreen />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Đặt địa chỉ của Trần Thu Hà làm mặc định" }),
    );
    await waitFor(() =>
      expect([...put.mock.calls, ...patch.mock.calls, ...post.mock.calls]).toHaveLength(1),
    );
    const [url] = [...put.mock.calls, ...patch.mock.calls, ...post.mock.calls][0]!;
    expect(url).toContain(`${BOOK}/${haHanoi!.addressId}/default`);
  });

  it("asks before an address goes, saying which and what takes its place", async () => {
    backend(async () => ({ data: [namHcm, haHanoi, namBilling] }));
    const remove = vi.spyOn(api, "delete").mockResolvedValue({ data: null });
    renderWithProviders(<AddressBookScreen />);

    const [first] = await waitFor(() => cards("Giao hàng"));
    await userEvent.click(
      within(first!).getByRole("button", { name: "Xóa địa chỉ của Nguyễn Hoài Nam" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Xóa địa chỉ này?" });
    expect(dialog).toHaveTextContent("12 Nguyễn Huệ, Tòa Saigon Centre, tầng 5");
    expect(dialog).toHaveTextContent(
      "Đây là địa chỉ giao hàng mặc định. Sau khi xóa, địa chỉ của Trần Thu Hà trở thành mặc định.",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Quay lại" }));
    expect(remove).not.toHaveBeenCalled();

    // The only one of its kind: nothing can take its place.
    await userEvent.click(
      within(cards("Xuất hóa đơn")[0]!).getByRole("button", { name: /^Xóa địa chỉ của/ }),
    );
    const again = await screen.findByRole("dialog");
    expect(again).toHaveTextContent("Đây là địa chỉ xuất hóa đơn duy nhất trong sổ.");
    await userEvent.click(within(again).getByRole("button", { name: "Xóa địa chỉ" }));
    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith(expect.stringContaining(namBilling!.addressId)),
    );
  });

  it("says an empty book is empty, and how to fill it", async () => {
    backend(async () => ({ data: [] }));
    renderWithProviders(<AddressBookScreen />);
    expect(await screen.findByText("Sổ địa chỉ đang trống")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm địa chỉ đầu tiên" })).toHaveAttribute(
      "href",
      "/account/addresses/new",
    );
    expect(screen.queryByRole("link", { name: "Thêm địa chỉ" })).not.toBeInTheDocument();
  });

  it("keeps the addresses it has when reading them again fails, and offers another try", async () => {
    const book = vi
      .fn<() => Promise<{ data: unknown }>>()
      .mockResolvedValueOnce({ data: [namHcm] })
      .mockRejectedValueOnce(new ApiError(403, "FORBIDDEN", "Không có quyền"))
      .mockResolvedValue({ data: [namHcm, haHanoi] });
    backend(book);
    const { client } = renderWithProviders(<AddressBookScreen />);
    await screen.findByRole("region", { name: "Giao hàng" });

    void client.refetchQueries();
    expect(await screen.findByText("Chưa cập nhật được sổ địa chỉ")).toBeInTheDocument();
    expect(cards("Giao hàng")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(cards("Giao hàng")).toHaveLength(2));
    expect(screen.queryByText("Chưa cập nhật được sổ địa chỉ")).not.toBeInTheDocument();
  });
});
