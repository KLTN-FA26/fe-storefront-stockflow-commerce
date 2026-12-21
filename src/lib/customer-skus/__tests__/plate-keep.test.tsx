import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlateKeepNote } from "@/components/storefront/plate-keep-note";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { mockPlateKeep } from "@/lib/api/mock-customer-skus";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { getPlateKeep, PLATE_KEEP_CONCURRENCY } from "../api";
import { PlateKeepLine } from "../plate-keep-line";
import { plateKeepDtoSchema } from "../schemas";

const sku = "CUP-KH0010-001";
const now = new Date("2026-12-18T03:00:00Z");

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("plate keep: API", () => {
  it("reads the customer's own SKU and parses the day", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockResolvedValueOnce({ status: 200, data: { sku, keepUntil: "2027-06-20" } });
    await expect(getPlateKeep(sku)).resolves.toEqual({ sku, keepUntil: "2027-06-20" });
    expect(get).toHaveBeenCalledWith(`/customer-skus/me/${sku}/plate-keep`, {});
  });

  it("is null on 204: the envelope unwrap leaves the empty body as ''", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({ status: 204, data: "" });
    await expect(getPlateKeep(sku)).resolves.toBeNull();
  });

  it("is null for a SKU that is not the customer's (404) and throws anything else", async () => {
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError(404, "CUSTOMER_SKU_NOT_FOUND", "x"));
    await expect(getPlateKeep(sku)).resolves.toBeNull();
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError(500, "INTERNAL_ERROR", "x"));
    await expect(getPlateKeep(sku)).rejects.toBeInstanceOf(ApiError);
  });

  it("is a contract break when the day is not a LocalDate", () => {
    expect(() => plateKeepDtoSchema.parse({ sku, keepUntil: "20/06/2027" })).toThrow();
  });

  it(`keeps at most ${PLATE_KEEP_CONCURRENCY} reads in flight for a long list`, async () => {
    let inFlight = 0;
    let most = 0;
    vi.spyOn(api, "get").mockImplementation(async () => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return { status: 204, data: "" };
    });
    const all = await Promise.all(Array.from({ length: 12 }, (_, i) => getPlateKeep(`SKU-${i}`)));
    expect(all.every((answer) => answer === null)).toBe(true);
    expect(most).toBe(PLATE_KEEP_CONCURRENCY);
  });

  it("never lets a call made while a slot changes hands make it one too many", async () => {
    let inFlight = 0;
    let most = 0;
    const finish: (() => void)[] = [];
    vi.spyOn(api, "get").mockImplementation(async () => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise<void>((resolve) => finish.push(resolve));
      inFlight -= 1;
      return { status: 204, data: "" };
    });
    const calls = Array.from({ length: PLATE_KEEP_CONCURRENCY + 1 }, (_, i) =>
      getPlateKeep(`A-${i}`),
    );
    await vi.waitFor(() => expect(finish).toHaveLength(PLATE_KEEP_CONCURRENCY));
    // One read ends while one waits; a new call arrives at every microtask of the hand-over.
    finish.shift()!();
    for (let tick = 0; tick < 12; tick += 1) {
      calls.push(getPlateKeep(`B-${tick}`));
      await Promise.resolve();
    }
    expect(most).toBe(PLATE_KEEP_CONCURRENCY);
    // Let everything finish.
    while (inFlight > 0 || finish.length > 0) {
      finish.splice(0).forEach((done) => done());
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await Promise.all(calls);
  });
});

describe("plate keep: note", () => {
  it("reads 'Khuôn lưu đến' while kept and 'Hết hạn lưu khuôn' once the day has passed", () => {
    const { rerender } = render(<PlateKeepNote keepUntil="2027-06-20" now={now} />);
    expect(screen.getByText("Khuôn lưu đến 20/06/2027")).toBeInTheDocument();
    rerender(<PlateKeepNote keepUntil="2026-12-17" now={now} />);
    expect(screen.getByText("Hết hạn lưu khuôn 17/12/2026")).toBeInTheDocument();
    rerender(<PlateKeepNote keepUntil="2026-12-18" now={now} />);
    expect(screen.getByText("Khuôn lưu đến 18/12/2026")).toBeInTheDocument();
  });

  it("shows nothing without a day", () => {
    const { container } = render(<PlateKeepNote keepUntil={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("plate keep: line", () => {
  const permissions = (codes: string[]) => ({
    status: 200,
    data: { roles: ["CUSTOMER"], permissions: codes, dataScope: "OWN" },
  });

  it("shows the day of the line's SKU", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) =>
      url === "/identity/me/permissions"
        ? permissions(["catalog-storefront:READ"])
        : { status: 200, data: { sku, keepUntil: "2099-01-31" } },
    );
    renderWithProviders(<PlateKeepLine sku={sku} />);
    expect(await screen.findByText("Khuôn lưu đến 31/01/2099")).toBeInTheDocument();
  });

  it("asks nothing for a line without a SKU", () => {
    const get = vi.spyOn(api, "get").mockResolvedValue(permissions(["catalog-storefront:READ"]));
    renderWithProviders(<PlateKeepLine sku={null} />);
    expect(get).not.toHaveBeenCalledWith(expect.stringContaining("/plate-keep"), expect.anything());
  });
});

describe("plate keep: mock", () => {
  it("answers 204 or a day in the BE shape, the same each time for a SKU", () => {
    const answers = ["A-1", "B-2", "C-3", "D-4", "E-5", "F-6"].map((code) => mockPlateKeep(code));
    expect(answers.some((answer) => answer.status === 204)).toBe(true);
    for (const answer of answers.filter((a) => a.status === 200)) {
      expect(plateKeepDtoSchema.parse((answer.data as { data: unknown }).data)).toBeTruthy();
    }
    expect(mockPlateKeep("A-1")).toEqual(mockPlateKeep("A-1"));
  });
});
