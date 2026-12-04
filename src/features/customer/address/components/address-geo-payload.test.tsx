import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { AddressEditor } from "./address-editor";

// kltn-docs 18 BR-13 — what the address book sends: the picked point, or none of its three keys.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
vi.mock("@/hooks/use-vietnam-addresses", () => ({
  useVietnamAddresses: () => ({ provinces: [], wards: [], loading: false }),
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
