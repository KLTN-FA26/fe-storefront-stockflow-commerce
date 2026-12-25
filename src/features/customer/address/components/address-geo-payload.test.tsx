import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReactElement } from "react";

import { api } from "@/lib/api/client";
import { goongFake } from "@/test/goong-js-fake";
import { renderWithProviders } from "@/test/render";

import { MapKeyProvider } from "@/components/shared";

import { AddressEditor } from "./address-editor";

// kltn-docs 18 BR-13 — what the address book sends: the picked point, or none of its three keys.

vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"));
vi.mock("next/navigation", () => ({
  usePathname: () => "/account/addresses/new",
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock("@/hooks/use-vietnam-addresses", () => ({
  useVietnamAddresses: () => ({
    provinces: [{ value: "01", label: "Thành phố Hà Nội" }],
    wards: [{ value: "9001", label: "Xã Quang Minh" }],
    loading: false,
  }),
}));

const CUSTOMER_ID = "9d1e2f3a-4b5c-4d6e-8f70-1a2b3c4d5e6f";
const ADDRESS_ID = "6f1c2a3b-4d5e-4f60-8a71-0b2c3d4e5f60";
const saved = {
  addressId: ADDRESS_ID,
  customerId: CUSTOMER_ID,
  type: "SHIPPING",
  recipientName: "Nguyễn Hoài Nam",
  phone: "+84908111222",
  line1: "12 Nguyễn Huệ",
  wardCode: "26734",
  wardName: "Phường Sài Gòn",
  provinceCode: "79",
  provinceName: "Thành phố Hồ Chí Minh",
  countryCode: "VN",
  defaultAddress: true,
  version: 3,
};
const GEO_KEYS = ["latitude", "longitude", "geoSource"];

let address: Record<string, unknown>;

beforeEach(() => {
  goongFake.reset();
  address = saved;
  vi.spyOn(api, "get").mockImplementation(async (url) => {
    if (url === "/customers/me") return { data: { customerId: CUSTOMER_ID } };
    if (url === `/customers/${CUSTOMER_ID}/addresses`) return { data: [address] };
    if (url === "/geo/address-suggestions")
      return {
        data: [{ placeId: "goong/abc==", description: "KCN Quang Minh, Mê Linh, Hà Nội" }],
      };
    if (url === "/geo/address-suggestions/place")
      return { status: 200, data: { lat: 21.180561, lng: 105.76239 } };
    throw new Error(`unexpected GET ${url}`);
  });
  vi.spyOn(api, "put").mockImplementation(async (_url, body) => ({
    data: { ...saved, ...(body as object), version: 4 },
  }));
});
afterEach(() => vi.restoreAllMocks());

const street = () => screen.findByRole("combobox", { name: "Số nhà, tên đường" });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
const sentBody = async () => {
  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
  return vi.mocked(api.put).mock.calls[0]?.[1] as Record<string, unknown>;
};

async function pickSuggestion() {
  const input = await street();
  await userEvent.clear(input);
  await userEvent.type(input, "KCN Quang");
  await userEvent.click((await screen.findAllByRole("option"))[0]!);
  expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
}

describe("address payload with coordinates (BR-13)", () => {
  it.each([
    ["Tỉnh/Thành phố", "Thành phố Hà Nội"],
    ["Phường/Xã", "Xã Quang Minh"],
  ])("clears a saved PIN point when changing %s", async (label, option) => {
    address = { ...saved, latitude: 10.7751, longitude: 106.7041, geoSource: "PIN" };
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("combobox", { name: label }));
    await userEvent.click(screen.getByRole("option", { name: option }));
    expect(screen.queryByText("Đã xác định vị trí trên bản đồ")).not.toBeInTheDocument();
    if (label === "Tỉnh/Thành phố") {
      await userEvent.click(screen.getByRole("combobox", { name: "Phường/Xã" }));
      await userEvent.click(screen.getByRole("option", { name: "Xã Quang Minh" }));
    }
    await save();
    const body = await sentBody();
    for (const key of GEO_KEYS) expect(body).not.toHaveProperty(key);
  });

  it("keeps the point when selecting the current region again", async () => {
    address = { ...saved, latitude: 10.7751, longitude: 106.7041, geoSource: "GOONG" };
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    await street();
    for (const [label, option] of [
      ["Tỉnh/Thành phố", saved.provinceName],
      ["Phường/Xã", saved.wardName],
    ] as const) {
      await userEvent.click(screen.getByRole("combobox", { name: label }));
      await userEvent.click(screen.getByRole("option", { name: option }));
    }
    await save();
    expect(await sentBody()).toMatchObject({
      latitude: 10.7751,
      longitude: 106.7041,
      geoSource: "GOONG",
    });
  });

  it("ignores a pending place result after the customer changes region", async () => {
    let resolvePlace: (value: { status: number; data: object }) => void = () => undefined;
    const pending = new Promise<{ status: number; data: object }>((resolve) => {
      resolvePlace = resolve;
    });
    const get = vi.mocked(api.get).getMockImplementation();
    if (!get) throw new Error("missing GET mock");
    vi.mocked(api.get).mockImplementation((url, config) => {
      if (url === "/geo/address-suggestions/place") return pending;
      return get(url, config);
    });
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    const input = await street();
    await userEvent.clear(input);
    await userEvent.type(input, "KCN Quang");
    await userEvent.click((await screen.findAllByRole("option"))[0]!);
    await userEvent.click(screen.getByRole("combobox", { name: "Phường/Xã" }));
    await userEvent.click(screen.getByRole("option", { name: "Xã Quang Minh" }));
    await act(async () => {
      resolvePlace({ status: 200, data: { lat: 21.180561, lng: 105.76239 } });
      await pending;
    });
    await save();
    const body = await sentBody();
    for (const key of GEO_KEYS) expect(body).not.toHaveProperty(key);
  });

  it("sends the picked point with geoSource GOONG", async () => {
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    await pickSuggestion();
    await save();

    expect(await sentBody()).toMatchObject({
      line1: "KCN Quang Minh, Mê Linh, Hà Nội",
      latitude: 21.180561,
      longitude: 105.76239,
      geoSource: "GOONG",
    });
  });

  it("sends none of the three keys once the picked text was edited", async () => {
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    await pickSuggestion();
    await userEvent.type(await street(), " lô CN3");
    await save();

    const body = await sentBody();
    expect(body.line1).toBe("KCN Quang Minh, Mê Linh, Hà Nội lô CN3");
    for (const key of GEO_KEYS) expect(body).not.toHaveProperty(key);
  });

  it("saves a hand-typed address without coordinates", async () => {
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    const input = await street();
    await userEvent.clear(input);
    await userEvent.type(input, "Số 5 ngõ 10");
    await userEvent.keyboard("{Escape}");
    await save();

    const body = await sentBody();
    expect(body.line1).toBe("Số 5 ngõ 10");
    for (const key of GEO_KEYS) expect(body).not.toHaveProperty(key);
  });

  it("keeps the saved point when another field is edited", async () => {
    address = { ...saved, latitude: 10.774312, longitude: 106.703488, geoSource: "GOONG" };
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Người nhận"), " Anh");
    await save();

    expect(await sentBody()).toMatchObject({
      latitude: 10.774312,
      longitude: 106.703488,
      geoSource: "GOONG",
    });
  });
});

describe("address payload with a pin on the map (PIN)", () => {
  const renderWithKey = (ui: ReactElement) =>
    renderWithProviders(<MapKeyProvider mapKey="test-key">{ui}</MapKeyProvider>);
  const pinShown = () => screen.findByRole("img", { name: "Ghim vị trí" });

  it("shows no map without a key, even with a point", async () => {
    address = { ...saved, latitude: 10.7751, longitude: 106.7041, geoSource: "PIN" };
    renderWithProviders(<AddressEditor addressId={ADDRESS_ID} />);
    expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Bản đồ vị trí" })).not.toBeInTheDocument();
    expect(goongFake.maps).toHaveLength(0);
  });

  it("shows the map of Vietnam without a pin before any point, then flies to the picked place", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await street();
    expect(screen.getByRole("region", { name: "Bản đồ vị trí" })).toBeInTheDocument();
    expect(screen.getByText("Chạm để ghim")).toBeInTheDocument();
    await waitFor(() => expect(goongFake.maps).toHaveLength(1));
    expect(goongFake.hasPin()).toBe(false);
    await pickSuggestion();
    await pinShown();
    expect(goongFake.pin().lngLat).toEqual([105.76239, 21.180561]);
    expect(goongFake.pin().draggable).toBe(true);
    expect(goongFake.map().flyTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [105.76239, 21.180561] }),
    );
  });

  it("a tap on the map sets the pin there, sent with geoSource PIN — no suggestion needed", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await street();
    await waitFor(() => expect(goongFake.maps).toHaveLength(1));
    act(() => goongFake.map().click(10.77654321, 106.70123456));
    await pinShown();
    expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
    await save();

    expect(await sentBody()).toMatchObject({
      latitude: 10.776543,
      longitude: 106.701235,
      geoSource: "PIN",
    });
  });

  it("refuses a tap out of Vietnam: no pin, nothing sent", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await street();
    await waitFor(() => expect(goongFake.maps).toHaveLength(1));
    act(() => goongFake.map().click(48.85, 2.35));
    expect(goongFake.hasPin()).toBe(false);
    await save();

    const body = await sentBody();
    for (const key of GEO_KEYS) expect(body).not.toHaveProperty(key);
  });

  it("a billing address has no map (only a shipping address is delivered to)", async () => {
    renderWithKey(<AddressEditor />);
    await street();
    expect(screen.getByRole("region", { name: "Bản đồ vị trí" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Xuất hóa đơn" }));
    expect(screen.queryByRole("region", { name: "Bản đồ vị trí" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Giao hàng" }));
    expect(screen.getByRole("region", { name: "Bản đồ vị trí" })).toBeInTheDocument();
  });

  it("offers the same draggable map on the new-address form", async () => {
    renderWithKey(<AddressEditor />);
    await pickSuggestion();
    await pinShown();
    expect(goongFake.pin().draggable).toBe(true);
  });

  it("sends the dragged spot with geoSource PIN, kept to 6 decimals", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await pickSuggestion();
    await pinShown();
    act(() => goongFake.pin().drag(21.18123456, 105.76345678));
    await save();

    expect(await sentBody()).toMatchObject({
      line1: "KCN Quang Minh, Mê Linh, Hà Nội",
      latitude: 21.181235,
      longitude: 105.763457,
      geoSource: "PIN",
    });
  });

  it("refuses a pin dragged out of Vietnam: the pin goes back and the picked point stays", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await pickSuggestion();
    await pinShown();
    act(() => goongFake.pin().drag(48.85, 2.35));
    expect(goongFake.pin().lngLat).toEqual([105.76239, 21.180561]);
    await save();

    expect(await sentBody()).toMatchObject({ latitude: 21.180561, geoSource: "GOONG" });
  });

  it("sends none of the three keys once the text is edited after a drag", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await pickSuggestion();
    await pinShown();
    act(() => goongFake.pin().drag(21.1812, 105.7634));
    await userEvent.type(await street(), " lô CN3");
    // The map stays (to pin again), without the pin of the text no longer there.
    expect(screen.getByRole("region", { name: "Bản đồ vị trí" })).toBeInTheDocument();
    expect(goongFake.hasPin()).toBe(false);
    await save();

    const body = await sentBody();
    for (const key of GEO_KEYS) expect(body).not.toHaveProperty(key);
  });

  it("goes back to GOONG when a suggestion is picked after a drag", async () => {
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await pickSuggestion();
    await pinShown();
    act(() => goongFake.pin().drag(21.1812, 105.7634));
    await pickSuggestion();
    await save();

    expect(await sentBody()).toMatchObject({
      latitude: 21.180561,
      longitude: 105.76239,
      geoSource: "GOONG",
    });
  });

  it("keeps a saved PIN point, shown on the map, when another field is edited", async () => {
    address = { ...saved, latitude: 10.7751, longitude: 106.7041, geoSource: "PIN" };
    renderWithKey(<AddressEditor addressId={ADDRESS_ID} />);
    await pinShown();
    expect(goongFake.pin().lngLat).toEqual([106.7041, 10.7751]);
    await userEvent.type(screen.getByLabelText("Người nhận"), " Anh");
    await save();

    expect(await sentBody()).toMatchObject({
      latitude: 10.7751,
      longitude: 106.7041,
      geoSource: "PIN",
    });
  });
});
