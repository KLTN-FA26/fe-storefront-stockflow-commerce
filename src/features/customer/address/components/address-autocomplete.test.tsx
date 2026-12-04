import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { AddressForm } from "./address-form";

// kltn-docs 18 BR-13 — the street field's Goong suggestions, through the real api.ts + zod boundary.

const regions = vi.hoisted(() => ({
  provinces: [
    { value: "01", label: "Thành phố Hà Nội" },
    { value: "79", label: "Thành phố Hồ Chí Minh" },
  ],
  wards: { "01": [{ value: "9001", label: "Xã Quang Minh" }] } as Record<
    string,
    Array<{ value: string; label: string }>
  >,
}));

vi.mock("@/hooks/use-vietnam-addresses", () => ({
  useVietnamAddresses: (provinceCode: string) => ({
    provinces: regions.provinces,
    wards: regions.wards[provinceCode] ?? [],
    loading: false,
    error: null,
    retry: () => undefined,
  }),
}));

const SUGGESTIONS = [
  { placeId: "goong/abc==", description: "KCN Quang Minh, Mê Linh, Hà Nội" },
  { placeId: "goong/def==", description: "KCN Quang Minh 2, Mê Linh, Hà Nội" },
];
const PLACE = {
  formattedAddress: "KCN Quang Minh, Mê Linh, Hà Nội",
  lat: 21.180561,
  lng: 105.76239,
  provinceName: "Thành phố Hà Nội",
  wardName: "Xã Quang Minh",
};

type GeoAnswer = { status: number; data: unknown } | Error;
let suggestionsAnswer: GeoAnswer;
let placeAnswer: GeoAnswer;

const answer = async (result: GeoAnswer) => {
  if (result instanceof Error) throw result;
  return result;
};

beforeEach(() => {
  suggestionsAnswer = { status: 200, data: SUGGESTIONS };
  placeAnswer = { status: 200, data: PLACE };
  vi.spyOn(api, "get").mockImplementation(async (url) => {
    if (url === "/geo/address-suggestions") return answer(suggestionsAnswer);
    if (url === "/geo/address-suggestions/place") return answer(placeAnswer);
    throw new Error(`unexpected GET ${url}`);
  });
});
afterEach(() => vi.restoreAllMocks());

const calls = (url: string) => vi.mocked(api.get).mock.calls.filter(([called]) => called === url);
const street = () => screen.getByRole("combobox", { name: "Số nhà, tên đường" });
const located = () => screen.queryByText("Đã xác định vị trí trên bản đồ");
const notLocated = () => screen.queryByText("Chưa xác định vị trí trên bản đồ");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function renderForm(onSubmit = vi.fn()) {
  renderWithProviders(<AddressForm onSubmit={onSubmit} />);
  return onSubmit;
}

describe("AddressAutocomplete (BR-13)", () => {
  it("asks nothing below 3 characters", async () => {
    renderForm();
    await userEvent.type(street(), "KC ");
    await pause(450);
    expect(calls("/geo/address-suggestions")).toHaveLength(0);
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("asks once typing pauses, from 3 characters, and lists the suggestions", async () => {
    renderForm();
    await userEvent.type(street(), "KCN Quang");

    expect(await screen.findAllByRole("option")).toHaveLength(2);
    // Debounced: one call for the text typed, not one per key.
    expect(calls("/geo/address-suggestions")).toHaveLength(1);
    expect(calls("/geo/address-suggestions")[0]?.[1]).toMatchObject({
      params: { q: "KCN Quang" },
    });
    expect(street()).toHaveAttribute("aria-expanded", "true");
  });

  it("shows at most 5 suggestions", async () => {
    suggestionsAnswer = {
      status: 200,
      data: Array.from({ length: 7 }, (_, i) => ({
        placeId: `p${i}`,
        description: `Địa chỉ ${i}`,
      })),
    };
    renderForm();
    await userEvent.type(street(), "Địa chỉ");
    expect(await screen.findAllByRole("option")).toHaveLength(5);
  });

  it("picks with ↓ + Enter without submitting, keeps the point and pre-selects province and ward", async () => {
    const onSubmit = renderForm();
    expect(notLocated()).toBeInTheDocument();
    await userEvent.type(street(), "KCN Quang");
    await screen.findAllByRole("option");

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");

    expect(street()).toHaveValue("KCN Quang Minh, Mê Linh, Hà Nội");
    expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
    expect(calls("/geo/address-suggestions/place")[0]?.[1]).toMatchObject({
      params: { placeId: "goong/abc==" },
    });
    expect(screen.getByRole("combobox", { name: "Tỉnh/Thành phố" })).toHaveTextContent(
      "Thành phố Hà Nội",
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Phường/Xã" })).toHaveTextContent(
        "Xã Quang Minh",
      ),
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("closes the list with Escape", async () => {
    renderForm();
    await userEvent.type(street(), "KCN Quang");
    await screen.findAllByRole("option");
    await userEvent.keyboard("{Escape}");
    expect(street()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("drops the point as soon as the picked text is edited", async () => {
    renderForm();
    await userEvent.type(street(), "KCN Quang");
    await userEvent.click((await screen.findAllByRole("option"))[0]!);
    expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();

    await userEvent.type(street(), ", lô CN3");
    expect(located()).not.toBeInTheDocument();
    expect(notLocated()).toBeInTheDocument();
  });

  it("keeps the picked text without a point when the place answers 204", async () => {
    placeAnswer = { status: 204, data: "" };
    renderForm();
    await userEvent.type(street(), "KCN Quang");
    await userEvent.click((await screen.findAllByRole("option"))[0]!);

    await waitFor(() => expect(calls("/geo/address-suggestions/place")).toHaveLength(1));
    await pause(50);
    expect(street()).toHaveValue("KCN Quang Minh, Mê Linh, Hà Nội");
    expect(notLocated()).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not pre-select a province whose name matches two entries", async () => {
    const original = regions.provinces;
    regions.provinces = [...original, { value: "99", label: "thành phố hà nội " }];
    try {
      renderForm();
      await userEvent.type(street(), "KCN Quang");
      await userEvent.click((await screen.findAllByRole("option"))[0]!);
      expect(await screen.findByText("Đã xác định vị trí trên bản đồ")).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Tỉnh/Thành phố" })).toHaveTextContent(
        "Chọn tỉnh/thành phố",
      );
    } finally {
      regions.provinces = original;
    }
  });

  it.each([
    ["an empty list (feature off)", { status: 200, data: [] }],
    ["a failed request (Goong down, refused)", new ApiError(500, "INTERNAL_ERROR", "Lỗi máy chủ")],
  ])("stays a plain text input on %s, with no error shown", async (_case, result) => {
    suggestionsAnswer = result;
    const onSubmit = renderForm();
    await userEvent.type(street(), "12 Nguyễn Huệ");
    await waitFor(() => expect(calls("/geo/address-suggestions")).toHaveLength(1));
    await pause(50);

    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(street()).toHaveAttribute("aria-expanded", "false");
    expect(within(document.body).queryByRole("alert")).not.toBeInTheDocument();
    expect(street()).toHaveValue("12 Nguyễn Huệ");
    expect(notLocated()).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
