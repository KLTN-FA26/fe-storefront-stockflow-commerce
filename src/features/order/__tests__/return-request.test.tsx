import { webcrypto } from "node:crypto";

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { storageClient } from "@/lib/api/storage-client";
import { customerReturnDtoSchema } from "@/lib/returns";
import { beReturn, RETURN_ID } from "@/lib/returns/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderHeaderActions } from "../components/order-header-actions";
import { OrderHelpCard } from "../components/order-help-card";
import { ReturnRequestScreen } from "../components/return-request-screen";
import {
  allowedReturnReasons,
  amountOf,
  deliveredText,
  lastDayOf,
  numberedDeliveries,
  pastDeliveries,
  quantitiesFor,
  returnClaims,
  returnFormSchema,
  returnableLines,
} from "../return-form";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

const push = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), notFound: () => notFound() }));

const TEE = "1a2b3c4d-0000-4000-8000-000000000001";
const MUG = "1a2b3c4d-0000-4000-8000-000000000002"; // in theo thiết kế
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const delivered = (days = 1) => ({
  ...beOrder,
  status: "DELIVERED",
  statusGroup: "DELIVERED",
  deliveryState: "DELIVERED",
  timeline: [
    ...beOrder.timeline,
    { status: "DELIVERED", statusGroup: "DELIVERED", occurredAt: daysAgo(days) },
  ],
});
const emptyPage = {
  items: [],
  page: 0,
  size: 100,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

function backend(order: unknown, permissions = ["sales-rmas:CREATE", "sales-rmas:READ"]) {
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions")
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    if (url === `/orders/me/${orderId}`) return { data: order };
    if (url === "/returns/me") return { data: emptyPage };
    throw new ApiError(404, "NOT_FOUND", url);
  });
}

/** BE `UploadSlot`: a signed PUT whose headers include one the browser sets itself. */
const UPLOAD_ID = "a91d0000-0000-4000-8000-000000000001";
const SLOT = {
  uploadId: UPLOAD_ID,
  method: "PUT",
  url: "https://store.example.test/incoming/x?X-Amz-Signature=sig",
  headers: { "Content-Type": "image/jpeg", "content-length": "1", "x-amz-checksum-sha256": "c2ln" },
  expiresAt: "2026-12-03T10:15:00Z",
};

/** The return endpoints a submission reaches: open, then slot → PUT → attach per photo. */
function returnsApi(opened = beReturn({ status: "REQUESTED", orderId, evidence: [] })) {
  return vi.spyOn(api, "post").mockImplementation(async (url: string) => {
    if (url === `/orders/${orderId}/returns`) return { data: opened };
    if (url === `/returns/${RETURN_ID}/evidence/uploads`) return { data: SLOT };
    if (url === `/returns/${RETURN_ID}/evidence`)
      return { data: beReturn({ status: "REQUESTED" }) };
    throw new ApiError(404, "NOT_FOUND", url);
  });
}

const storeAnswers = () => vi.spyOn(storageClient, "request");
const storeFailure = () =>
  new AxiosError("Bad gateway", "ERR_BAD_RESPONSE", undefined, undefined, {
    status: 502,
  } as AxiosResponse);

const goodsPart = () => screen.findByRole("region", { name: "Hàng muốn trả" });
/** Goods to choose from, by their code here (the fixture has no names); a chosen one is named on the slip as well. */
const tileOf = async (sku: string, on?: HTMLElement) =>
  (await within(on ?? (await goodsPart())).findByText(sku)).closest("li")!;
/** All that came on one delivery. */
const deliveryGoods = (name: string) => screen.findByRole("group", { name });
const more = (tile: HTMLElement) => within(tile).getByRole("button", { name: "Tăng số lượng" });
const slip = () => screen.getByRole("region", { name: "Phiếu trả hàng" });

async function fillTeeDamagedWithPhoto() {
  await userEvent.click(more(await tileOf("TEE-CLASSIC-WHT-M")));
  await userEvent.click(screen.getByRole("radio", { name: /Hư hỏng khi vận chuyển/ }));
  await userEvent.upload(
    screen.getByLabelText("Ảnh chụp lỗi hoặc hư hỏng"),
    new File(["x"], "mop.jpg", { type: "image/jpeg" }),
  );
}

beforeEach(() => {
  signIn();
  // jsdom has no SubtleCrypto: the slot request needs the photo's SHA-256.
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  push.mockClear();
  signOut();
});

describe("return form rules (BE ReturnRequest.open)", () => {
  const order = orderDtoSchema.parse(delivered());
  const held = customerReturnDtoSchema.parse(
    beReturn({
      status: "RESOLVED",
      lines: [{ ...beReturn().lines[0], orderLineId: TEE, refundQuantity: 1 }],
    }),
  );
  const lines = returnableLines(order.lines, [held]);
  const photo = new File(["x"], "a.jpg", { type: "image/jpeg" });
  const valid = {
    quantities: { [TEE]: 1, [MUG]: 0 },
    reasonCode: "DAMAGED_IN_TRANSIT" as const,
    description: "",
    photos: [photo],
  };

  it("leaves what other returns hold out of what can still be returned", () => {
    expect(lines.find((l) => l.lineId === TEE)).toMatchObject({ delivered: 2, claimed: 1, max: 1 });
    expect(lines.find((l) => l.lineId === MUG)).toMatchObject({ printed: true, max: 1 });
  });

  it("needs a line, a photo, at most what is left, and a text for OTHER", () => {
    const schema = returnFormSchema(lines);
    expect(schema.safeParse(valid).success).toBe(true);
    const paths = (values: unknown) =>
      (schema.safeParse(values).error?.issues ?? []).map((issue) => issue.path.join("."));
    expect(paths({ ...valid, quantities: { [TEE]: 0 } })).toContain("quantities");
    expect(paths({ ...valid, quantities: { [TEE]: 2 } })).toContain(`quantities.${TEE}`);
    expect(paths({ ...valid, photos: [] })).toContain("photos");
    expect(paths({ ...valid, reasonCode: "OTHER" })).toContain("description");
  });

  it("takes printed goods back only for a named fault (BR-RMA-002)", () => {
    const schema = returnFormSchema(lines);
    const result = schema.safeParse({
      ...valid,
      quantities: { [MUG]: 1 },
      reasonCode: "OTHER",
      description: "Không thích",
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toContain("reasonCode");
  });

  it("offers only the named faults once a printed line is chosen, never SHORT_DELIVERY or CHANGED_MIND", () => {
    expect(allowedReturnReasons(lines, { [TEE]: 1 })).toEqual([
      "PRINT_DEFECT",
      "DESIGN_MISMATCH",
      "DAMAGED_IN_TRANSIT",
      "WRONG_ITEM",
      "OTHER",
    ]);
    expect(allowedReturnReasons(lines, { [TEE]: 1, [MUG]: 1 })).not.toContain("OTHER");
  });

  it("caps the description at 2000 characters", () => {
    const schema = returnFormSchema(lines);
    const paths = (values: unknown) =>
      (schema.safeParse(values).error?.issues ?? []).map((issue) => issue.path.join("."));
    expect(paths({ ...valid, description: "x".repeat(2000) })).not.toContain("description");
    expect(paths({ ...valid, description: "x".repeat(2001) })).toContain("description");
  });
});

describe("shipment line names (BE CustomerOrderShipmentLine.productName / variantName)", () => {
  it("names each line by its product and variant, and keeps a missing name null", () => {
    const order = orderDtoSchema.parse(delivered());
    const lines = returnableLines(order.lines, [], {
      shipmentId: "5e000000-0000-4000-8000-000000000001",
      lines: [
        {
          orderLineId: TEE,
          quantity: 2,
          returnableQuantity: 2,
          productName: "Áo thun Classic",
          variantName: "Trắng / M",
        },
        { orderLineId: MUG, quantity: 1, returnableQuantity: 0, productName: null },
      ],
    });
    expect(lines.find((l) => l.lineId === TEE)).toMatchObject({
      productName: "Áo thun Classic",
      variantName: "Trắng / M",
      max: 2,
    });
    expect(lines.find((l) => l.lineId === MUG)).toMatchObject({ productName: null, max: 0 });
  });
});

describe("per-shipment limits (BE CustomerOrderShipmentLine.returnableQuantity, WF-05 TH-1)", () => {
  const order = orderDtoSchema.parse(delivered());
  const S1 = "5e000000-0000-4000-8000-000000000001";
  const onS1 = [
    { orderLineId: TEE, quantity: 1, returnableQuantity: 1 },
    { orderLineId: MUG, quantity: 1, returnableQuantity: 0 },
  ];

  it("bounds each line by what the chosen shipment may still return, not the whole order", () => {
    const lines = returnableLines(order.lines, [], { shipmentId: S1, lines: onS1 });
    expect(lines.find((l) => l.lineId === TEE)).toMatchObject({ delivered: 1, max: 1 });
    // 0 locks the line ("Không trả thêm được").
    expect(lines.find((l) => l.lineId === MUG)).toMatchObject({ delivered: 1, max: 0 });
  });

  it("offers only the lines the shipment carried", () => {
    const lines = returnableLines(order.lines, [], {
      shipmentId: S1,
      lines: [{ orderLineId: TEE, quantity: 2, returnableQuantity: 2 }],
    });
    expect(lines.map((l) => l.lineId)).toEqual([TEE]);
  });

  it("falls back to the whole order when the BE sends no shipment lines", () => {
    const lines = returnableLines(order.lines, [], { shipmentId: S1 });
    expect(lines.map((l) => [l.lineId, l.max])).toEqual([
      [TEE, 2],
      [MUG, 1],
    ]);
  });

  it("keeps what still fits after the shipment changes, and drops the rest", () => {
    const lines = returnableLines(order.lines, [], {
      shipmentId: S1,
      lines: [
        { orderLineId: TEE, quantity: 2, returnableQuantity: 1 },
        { orderLineId: MUG, quantity: 1, returnableQuantity: 0 },
      ],
    });
    expect(quantitiesFor(lines, { [TEE]: 2, [MUG]: 1, other: 3 })).toEqual({ [TEE]: 1, [MUG]: 0 });
    expect(quantitiesFor(lines)).toEqual({ [TEE]: 0, [MUG]: 0 });
  });
});

/** The TEE line ordered in cartons (14 BR-08 4B-2): 3 cartons of 1,000 pieces. */
const inCartons = (overrides: Record<string, unknown> = {}) => {
  const order = delivered();
  return {
    ...order,
    lines: order.lines.map((line) =>
      line.lineId === TEE
        ? { ...line, quantity: 3000, cartons: 3, unitsPerCarton: 1000, ...overrides }
        : line,
    ),
  };
};

describe("returns in whole cartons (chốt 2026-12-05; 17 §4.10 bước 39)", () => {
  const S1 = "5e000000-0000-4000-8000-000000000001";

  it("counts a line ordered in cartons in whole cartons, and keeps the loose rest apart", () => {
    const order = orderDtoSchema.parse(inCartons());
    const lines = returnableLines(order.lines, [], {
      shipmentId: S1,
      lines: [{ orderLineId: TEE, quantity: 3000, returnableQuantity: 2400 }],
    });
    expect(lines.find((l) => l.lineId === TEE)).toMatchObject({
      max: 2400,
      choosable: 2,
      leftover: 400,
    });
  });

  it("keeps a line not ordered in cartons in pieces", () => {
    const order = orderDtoSchema.parse(inCartons());
    const mug = returnableLines(order.lines, []).find((l) => l.lineId === MUG);
    expect(mug).toMatchObject({ max: 1, choosable: 1, leftover: 0 });
  });

  it("caps the form at whole cartons and sends the BE pieces", () => {
    const order = orderDtoSchema.parse(inCartons());
    const lines = returnableLines(order.lines, [], {
      shipmentId: S1,
      lines: [
        { orderLineId: TEE, quantity: 3000, returnableQuantity: 2400 },
        { orderLineId: MUG, quantity: 1, returnableQuantity: 1 },
      ],
    });
    expect(quantitiesFor(lines, { [TEE]: 3, [MUG]: 1 })).toEqual({ [TEE]: 2, [MUG]: 1 });
    const schema = returnFormSchema(lines);
    const issues = schema.safeParse({
      quantities: { [TEE]: 3 },
      reasonCode: "DAMAGED_IN_TRANSIT",
      description: "",
      photos: [new File(["x"], "a.jpg", { type: "image/jpeg" })],
    }).error?.issues;
    expect(issues?.find((i) => i.path.join(".") === `quantities.${TEE}`)?.message).toBe(
      "Tối đa 2 thùng.",
    );
    expect(returnClaims(lines, { [TEE]: 2, [MUG]: 1 })).toEqual([
      { orderLineId: TEE, quantity: 2000 },
      { orderLineId: MUG, quantity: 1 },
    ]);
    expect(returnClaims(lines, { [TEE]: 0, [MUG]: 0 })).toEqual([]);
  });

  it("lets the customer pick cartons and opens the return for their pieces", async () => {
    backend(inCartons());
    const post = returnsApi();
    storeAnswers().mockResolvedValue({ status: 200 } as AxiosResponse);
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    const tee = await tileOf("TEE-CLASSIC-WHT-M");
    expect(within(tee).getByText(/Đã giao 3 thùng \(1\.000 cái\/thùng\)/)).toBeInTheDocument();
    // All that came can go back: nothing more to say of it.
    expect(within(tee).queryByText(/Còn trả được/)).toBeNull();
    await userEvent.click(more(tee));
    await userEvent.click(more(tee));
    expect(within(slip()).getByText("2 thùng (2.000 cái)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: /Hư hỏng khi vận chuyển/ }));
    await userEvent.upload(
      screen.getByLabelText("Ảnh chụp lỗi hoặc hư hỏng"),
      new File(["x"], "mop.jpg", { type: "image/jpeg" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));

    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![1]).toMatchObject({ lines: [{ orderLineId: TEE, quantity: 2000 }] });
  });

  it("takes all that came of the goods back with one press", async () => {
    backend(inCartons());
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    await userEvent.click(await screen.findByRole("button", { name: "Trả hết TEE-CLASSIC-WHT-M" }));
    expect(within(slip()).getByText("3 thùng (3.000 cái)")).toBeInTheDocument();
    expect(more(await tileOf("TEE-CLASSIC-WHT-M"))).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^Trả hết/ })).toBeNull();
  });

  it("sends the loose rest that is not a whole carton to us", async () => {
    backend(inCartons({ quantity: 400, cartons: null }));
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    const tee = await tileOf("TEE-CLASSIC-WHT-M");
    expect(within(tee).getByText("Không trả thêm được")).toBeInTheDocument();
    expect(
      within(tee).getByText(/Còn 400 cái lẻ không đủ thùng, Quý khách nhắn cho chúng tôi/),
    ).toBeInTheDocument();
  });
});

describe("what the page says of the goods and the days", () => {
  const S1 = "5e000000-0000-4000-8000-000000000001";
  const S2 = "5e000000-0000-4000-8000-000000000002";
  const arrived = (shipmentId: string, outcomeAt: string, status = "DELIVERED") => ({
    shipmentId,
    shipmentCode: null as string | null,
    status,
    outcomeAt,
    lines: null,
  });
  const order = (...shipments: ReturnType<typeof arrived>[]) =>
    orderDtoSchema.parse({ ...delivered(), shipments });
  const open = (one: ReturnType<typeof pastDeliveries>[number], over = {}) => ({
    ...one,
    windowOpen: true,
    returnable: true,
    ...over,
  });

  it("counts in cartons as long as they are whole", () => {
    expect(amountOf({ unitsPerCarton: 1000 }, 3000)).toBe("3 thùng");
    expect(amountOf({ unitsPerCarton: 1000 }, 2400)).toBe("2.400 cái");
    expect(amountOf({ unitsPerCarton: null }, 12)).toBe("12 cái");
    const lines = returnableLines(orderDtoSchema.parse(inCartons()).lines, []);
    expect(deliveredText(lines)).toBe("TEE-CLASSIC-WHT-M 3 thùng, MUG-CERAMIC-11OZ 1 cái");
  });

  it("knows until when each delivery could be claimed, for the page that says it is over", () => {
    const past = pastDeliveries(
      order(
        arrived(S1, "2026-10-16T03:00:00Z"),
        arrived(S2, "2026-10-17T03:00:00Z", "HANDED_OVER"),
      ),
      7,
    );
    expect(past.map(({ shipmentId }) => shipmentId)).toEqual([S1]);
    // The 23rd is the last day; it ends at midnight in Vietnam.
    expect(past[0]!.windowEnd?.toISOString()).toBe("2026-10-23T17:00:00.000Z");
  });

  it("numbers deliveries as the order's page does, a failed one counted too, the newest first", () => {
    const coded = (n: number, shipmentId: string, status = "DELIVERED") => ({
      ...arrived(shipmentId, `2026-10-${15 + n}T03:00:00Z`, status),
      shipmentCode: `SO-1-S${n}`,
    });
    const delivered = order(
      coded(1, S1),
      coded(2, "5b1f0000-0000-4000-8000-0000000000ff", "DELIVERY_FAILED"),
      coded(3, S2),
    );
    const numbers = numberedDeliveries(delivered, pastDeliveries(delivered, 7));
    expect(numbers.map(({ number, shipment }) => [number, shipment.shipmentId])).toEqual([
      [3, S2],
      [1, S1],
    ]);
    // Deliveries without a code can only be counted.
    const nameless = order(
      arrived(S1, "2026-10-16T03:00:00Z"),
      arrived(S2, "2026-10-17T03:00:00Z"),
    );
    expect(
      numberedDeliveries(nameless, pastDeliveries(nameless, 7)).map(({ number }) => number),
    ).toEqual([2, 1]);
  });

  it("names a last day only when it is one, and still ahead", () => {
    const [first, second] = pastDeliveries(
      order(arrived(S1, "2026-10-16T03:00:00Z"), arrived(S2, "2026-10-18T03:00:00Z")),
      7,
    );
    const both = { shipments: [open(first!), open(second!)] };
    const dayOf = (iso: string | null) => iso?.slice(0, 10) ?? null;
    expect(lastDayOf(both, undefined, 7)).toBeNull();
    expect(dayOf(lastDayOf(both, S1, 7))).toBe("2026-10-23");
    expect(dayOf(lastDayOf(both, S2, 7))).toBe("2026-10-25");
    // Two deliveries of one day: the day is known before either is chosen.
    const sameDay = { ...both, shipments: [open(first!), open({ ...first!, shipmentId: S2 })] };
    expect(dayOf(lastDayOf(sameDay, undefined, 7))).toBe("2026-10-23");
    // The BE takes it back past our own count (a contract with more days): no day gone by is named.
    const late = { ...both, shipments: [open(first!, { windowOpen: false })] };
    expect(lastDayOf(late, S1, 7)).toBeNull();
    expect(dayOf(lastDayOf({ shipments: [], deliveredAt: "2026-10-16T03:00:00Z" }, "", 7))).toBe(
      "2026-10-23",
    );
  });
});

describe("ReturnRequestScreen (kltn-docs 17 §4.10)", () => {
  it("opens the return, uploads its photo through a signed URL and goes to the return's page", async () => {
    backend(delivered());
    const post = returnsApi();
    const store = storeAnswers().mockResolvedValue({ status: 200 } as AxiosResponse);
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    await fillTeeDamagedWithPhoto();
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith(`/account/returns/${RETURN_ID}`));
    const urls = post.mock.calls.map(([url]) => url);
    expect(urls).toEqual([
      `/orders/${orderId}/returns`,
      `/returns/${RETURN_ID}/evidence/uploads`,
      `/returns/${RETURN_ID}/evidence`,
    ]);
    const openBody = post.mock.calls[0]![1] as Record<string, unknown>;
    expect(openBody).toMatchObject({
      reasonCode: "DAMAGED_IN_TRANSIT",
      requestedResolution: "REFUND",
      lines: [{ orderLineId: TEE, quantity: 1 }],
    });
    // Late claims are Sales' only; the customer never sends one.
    expect(openBody).not.toHaveProperty("lateClaimReason");
    expect(post.mock.calls[1]![1]).toMatchObject({
      fileName: "mop.jpg",
      contentType: "image/jpeg",
      sizeBytes: 1,
      sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(post.mock.calls[2]![1]).toEqual({ uploadId: UPLOAD_ID });
    // The signed URL gets the file with its signed headers - never the app's bearer token.
    const put = store.mock.calls[0]![0];
    expect(put.url).toBe(SLOT.url);
    expect(put.method).toBe("PUT");
    expect(put.headers).toEqual({
      "Content-Type": "image/jpeg",
      "x-amz-checksum-sha256": "c2ln",
    });
    expect(JSON.stringify(put.headers)).not.toMatch(/authorization/i);
  });

  it("keeps the opened return and retries only the photo that failed", async () => {
    backend(delivered());
    const post = returnsApi();
    const store = storeAnswers()
      .mockRejectedValueOnce(storeFailure())
      .mockResolvedValue({ status: 200 } as AxiosResponse);
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    await fillTeeDamagedWithPhoto();
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));

    expect(await screen.findByText(/nhưng ảnh chưa gửi đủ/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith(`/account/returns/${RETURN_ID}`));
    expect(store).toHaveBeenCalledTimes(2);
    // The return was opened once; only the photo was sent again.
    expect(post.mock.calls.filter(([url]) => url === `/orders/${orderId}/returns`)).toHaveLength(1);
  });

  it("only attaches again a photo the store already holds", async () => {
    backend(delivered());
    let attachTries = 0;
    const post = vi.spyOn(api, "post").mockImplementation(async (url: string) => {
      if (url === `/orders/${orderId}/returns`)
        return { data: beReturn({ status: "REQUESTED", orderId }) };
      if (url === `/returns/${RETURN_ID}/evidence/uploads`) return { data: SLOT };
      attachTries += 1;
      if (attachTries === 1) throw new ApiError(503, "SERVICE_UNAVAILABLE", "busy");
      return { data: beReturn({ status: "REQUESTED" }) };
    });
    const store = storeAnswers().mockResolvedValue({ status: 200 } as AxiosResponse);
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    await fillTeeDamagedWithPhoto();
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));
    await userEvent.click(await screen.findByRole("button", { name: "Thử lại" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalled());
    expect(store).toHaveBeenCalledTimes(1);
    expect(
      post.mock.calls.filter(([url]) => url === `/returns/${RETURN_ID}/evidence/uploads`),
    ).toHaveLength(1);
    expect(post.mock.calls.at(-1)?.[1]).toEqual({ uploadId: UPLOAD_ID });
  });

  it("offers no OTHER reason once goods printed to the customer's design are chosen (BR-RMA-002)", async () => {
    backend(delivered());
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    expect(await screen.findByRole("radio", { name: /^Khác/ })).toBeInTheDocument();
    await userEvent.click(more(await tileOf("MUG-CERAMIC-11OZ")));
    expect(screen.queryByRole("radio", { name: /^Khác/ })).toBeNull();
    expect(screen.getByText(/chỉ nhận trả khi có lỗi cụ thể/)).toBeInTheDocument();
  });

  it("never offers OTHER where every line is printed: it could not be sent", async () => {
    const order = delivered();
    backend({ ...order, lines: order.lines.filter((line) => line.lineId === MUG) });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    expect(await screen.findByRole("radio", { name: /Giao sai hàng/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /^Khác/ })).toBeNull();
  });

  it("says how long there is to send it", async () => {
    backend(delivered(1));
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(await screen.findByText(/Còn 6 ngày để gửi yêu cầu/)).toBeInTheDocument();
  });

  it("fills the slip in as the claim is written", async () => {
    backend(delivered());
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    await goodsPart();
    expect(within(slip()).getAllByText("Chưa chọn")).toHaveLength(2);
    expect(within(slip()).getByText("Chưa có")).toBeInTheDocument();

    await fillTeeDamagedWithPhoto();
    expect(within(slip()).getByText("TEE-CLASSIC-WHT-M")).toBeInTheDocument();
    expect(within(slip()).getByText("Hư hỏng khi vận chuyển")).toBeInTheDocument();
    expect(within(slip()).getByText("1 ảnh")).toBeInTheDocument();
  });

  it("leads to the first part with something missing", async () => {
    backend(delivered());
    const post = vi.spyOn(api, "post");
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    const goods = await goodsPart();
    const send = () =>
      userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));

    await send();
    // Told by the number one is led to, not by an alert of its own.
    const missing = "Quý khách chọn ít nhất một mặt hàng và số lượng muốn trả.";
    expect(await within(goods).findByText(missing)).toBeInTheDocument();
    const [number] = within(goods).getAllByRole("textbox");
    expect(number).toBeInvalid();
    expect(number).toHaveAccessibleDescription(missing);
    expect(goods).toContainElement(document.activeElement as HTMLElement);

    await userEvent.click(more(await tileOf("TEE-CLASSIC-WHT-M")));
    await send();
    const faults = screen.getByRole("region", { name: "Lỗi của hàng" });
    await vi.waitFor(() => expect(faults).toContainElement(document.activeElement as HTMLElement));
    expect(within(faults).getByRole("radiogroup")).toHaveAccessibleDescription(
      "Quý khách chọn lỗi của hàng.",
    );
    expect(post).not.toHaveBeenCalled();
  });

  it("refuses a video before anything is sent", async () => {
    backend(delivered());
    const post = vi.spyOn(api, "post");
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    await goodsPart();
    // As if the browser's picker let it through (drag and drop does not read `accept`).
    await userEvent
      .setup({ applyAccept: false })
      .upload(
        screen.getByLabelText("Ảnh chụp lỗi hoặc hư hỏng"),
        new File(["x"], "clip.mp4", { type: "video/mp4" }),
      );
    // The field's hint also says no video is taken: the refusal is the alert naming the file.
    expect(screen.getByRole("alert")).toHaveTextContent(/clip\.mp4: chưa nhận video/);
    expect(post).not.toHaveBeenCalled();
  });

  it("asks for a photo before anything is sent", async () => {
    backend(delivered());
    const post = vi.spyOn(api, "post");
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    await userEvent.click(more(await tileOf("TEE-CLASSIC-WHT-M")));
    await userEvent.click(screen.getByRole("radio", { name: /Giao sai hàng/ }));
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));
    expect(await screen.findByText("Quý khách thêm ít nhất 1 ảnh chụp lỗi.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("explains that the 7-day window has passed", async () => {
    backend(delivered(10));
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(await screen.findByRole("heading", { name: "Đã hết hạn trả hàng" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nhắn cho chúng tôi" })).toHaveAttribute(
      "href",
      `/chat/new?kind=ORDER&id=${orderId}`,
    );
    expect(screen.queryByRole("button", { name: "Gửi yêu cầu trả hàng" })).toBeNull();
  });
});

describe("ReturnRequestScreen — an order delivered in several shipments (WF-05 TH-1)", () => {
  const S1 = "5e000000-0000-4000-8000-000000000001";
  const S2 = "5e000000-0000-4000-8000-000000000002";
  const shipment = (shipmentId: string | null, n: number, days: number) => ({
    shipmentId,
    shipmentCode: `SO-20261002-000436-S${n}`,
    status: "DELIVERED",
    packageCount: 1,
    handedOverAt: daysAgo(days + 1),
    outcomeAt: daysAgo(days),
  });

  it("asks which delivery the goods came on and sends its shipmentId", async () => {
    backend({ ...delivered(), shipments: [shipment(S1, 1, 3), shipment(S2, 2, 1)] });
    const post = vi.spyOn(api, "post").mockImplementation(async () => ({
      data: beReturn({ status: "REQUESTED", orderId, shipmentId: S2 }),
    }));
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    // This BE does not say what came on each: the goods stand there once their delivery is chosen.
    const second = await deliveryGoods("Lần giao 2");
    expect(within(await goodsPart()).queryByText("TEE-CLASSIC-WHT-M")).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: /Lần giao 2/ }));
    await userEvent.click(more(await tileOf("TEE-CLASSIC-WHT-M", second)));
    await userEvent.click(screen.getByRole("radio", { name: /Giao sai hàng/ }));
    await userEvent.upload(
      screen.getByLabelText("Ảnh chụp lỗi hoặc hư hỏng"),
      new File(["x"], "sai.jpg", { type: "image/jpeg" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));

    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      shipmentId: S2,
      lines: [{ orderLineId: TEE, quantity: 1 }],
    });
  });

  it("keeps a delivery past its window out of reach", async () => {
    backend({ ...delivered(), shipments: [shipment(S1, 1, 10), shipment(S2, 2, 1)] });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(await screen.findByRole("radio", { name: /Lần giao 1/ })).toBeDisabled();
    // The only delivery still in its window is chosen for the customer.
    expect(screen.getByRole("radio", { name: /Lần giao 2/ })).toBeChecked();
  });

  it("opens a return on a delivered shipment while the next one is still on its way", async () => {
    backend({
      ...delivered(),
      status: "SHIPPED",
      statusGroup: "SHIPPING",
      shipments: [shipment(S1, 1, 1), { shipmentId: S2, status: "HANDED_OVER" }],
    });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(await screen.findByRole("button", { name: "Gửi yêu cầu trả hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Lần giao/ })).toBeNull();
  });

  it("sends the customer to us when the deliveries carry no id", async () => {
    backend({ ...delivered(), shipments: [shipment(null, 1, 2), shipment(null, 2, 1)] });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(
      await screen.findByText(/Quý khách nhắn cho chúng tôi để mở yêu cầu/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gửi yêu cầu trả hàng" })).toBeNull();
  });

  it("limits each line to the chosen delivery and refits the quantities when it changes", async () => {
    backend({
      ...delivered(),
      shipments: [
        {
          ...shipment(S1, 1, 3),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 2, returnableQuantity: 2 },
            { orderLineId: MUG, sku: "MUG-CERAMIC-11OZ", quantity: 1, returnableQuantity: 0 },
          ],
        },
        {
          ...shipment(S2, 2, 1),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 1 },
          ],
        },
      ],
    });
    const post = vi.spyOn(api, "post").mockImplementation(async () => ({
      data: beReturn({ status: "REQUESTED", orderId, shipmentId: S2 }),
    }));
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);

    // What came on each delivery stands with it; picking there chooses that delivery.
    const first = await deliveryGoods("Lần giao 1");
    const second = await deliveryGoods("Lần giao 2");
    expect(
      within(await tileOf("MUG-CERAMIC-11OZ", first)).getByText("Không trả thêm được"),
    ).toBeInTheDocument();
    const tee = await tileOf("TEE-CLASSIC-WHT-M", first);
    await userEvent.click(more(tee));
    expect(screen.getByRole("radio", { name: /Lần giao 1/ })).toBeChecked();
    await userEvent.click(more(tee));
    expect(more(tee)).toBeDisabled();

    // The second delivery brought no mug and one tee: the two chosen tees refit to that one.
    await userEvent.click(screen.getByRole("radio", { name: /Lần giao 2/ }));
    expect(within(second).queryByText("MUG-CERAMIC-11OZ")).toBeNull();
    expect(more(await tileOf("TEE-CLASSIC-WHT-M", second))).toBeDisabled();
    expect(within(tee).getByRole("textbox")).toHaveValue("0");
    expect(within(slip()).getByText("1 cái")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: /Giao sai hàng/ }));
    await userEvent.upload(
      screen.getByLabelText("Ảnh chụp lỗi hoặc hư hỏng"),
      new File(["x"], "sai.jpg", { type: "image/jpeg" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));
    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      shipmentId: S2,
      lines: [{ orderLineId: TEE, quantity: 1 }],
    });
  });

  // SF-05: the BE's returnableQuantity decides, not the FE's own copy of the window.
  it("keeps a delivery the BE takes nothing more of out of reach, though its window is open", async () => {
    backend({
      ...delivered(),
      shipments: [
        {
          ...shipment(S1, 1, 2),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 0 },
          ],
        },
        {
          ...shipment(S2, 2, 1),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 1 },
          ],
        },
      ],
    });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(await screen.findByRole("radio", { name: /Lần giao 1/ })).toBeDisabled();
    const first = await deliveryGoods("Lần giao 1");
    expect(within(first).getByText("Đã có yêu cầu trả hàng")).toBeInTheDocument();
    // What it brought is still told, with nothing to choose.
    expect(within(first).getByText("TEE-CLASSIC-WHT-M 1 cái")).toBeInTheDocument();
    expect(within(first).queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("radio", { name: /Lần giao 2/ })).toBeChecked();
  });

  it("offers a delivery the BE still takes back after the FE's 7-day count, with no past date", async () => {
    backend({
      ...delivered(),
      shipments: [
        {
          ...shipment(S1, 1, 10),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 1 },
          ],
        },
        {
          ...shipment(S2, 2, 9),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 0 },
          ],
        },
      ],
    });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    const first = await screen.findByRole("radio", { name: /Lần giao 1/ });
    expect(first).toBeEnabled();
    expect(first).toBeChecked();
    expect(screen.getByText("Vẫn trả được")).toBeInTheDocument();
    expect(screen.queryByText(/ngày để gửi yêu cầu/)).toBeNull();
    expect(screen.getByRole("radio", { name: /Lần giao 2/ })).toBeDisabled();
    expect(screen.getByText(/^Đã hết hạn trả ngày/)).toBeInTheDocument();
  });

  it("says nothing is left to return when the BE takes no line of the only delivery", async () => {
    backend({
      ...delivered(),
      shipments: [
        {
          ...shipment(S1, 1, 1),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 2, returnableQuantity: 0 },
          ],
        },
      ],
    });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(
      await screen.findByRole("heading", { name: "Không còn hàng nào trả được" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gửi yêu cầu trả hàng" })).toBeNull();
  });

  // Q-15: a refund settled on one delivery does not close the others still in their window.
  it("opens a return on another delivery of an order already partly refunded", async () => {
    backend({
      ...delivered(),
      status: "PARTIALLY_REFUNDED",
      statusGroup: "PARTIALLY_RETURNED",
      deliveryState: "PARTIALLY_RETURNED",
      shipments: [
        {
          ...shipment(S1, 1, 3),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 0 },
          ],
        },
        {
          ...shipment(S2, 2, 1),
          lines: [
            { orderLineId: TEE, sku: "TEE-CLASSIC-WHT-M", quantity: 1, returnableQuantity: 1 },
          ],
        },
      ],
    });
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    expect(await screen.findByRole("radio", { name: /Lần giao 2/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" })).toBeInTheDocument();
  });

  it("shows the BE refusal of a missing delivery in Vietnamese", async () => {
    backend({ ...delivered(), shipments: [shipment(S1, 1, 1)] });
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(422, "RETURN_SHIPMENT_REQUIRED", "Name the delivery"),
    );
    renderWithProviders(<ReturnRequestScreen orderId={orderId} />);
    await userEvent.click(more(await tileOf("TEE-CLASSIC-WHT-M")));
    await userEvent.click(screen.getByRole("radio", { name: /Giao sai hàng/ }));
    await userEvent.upload(
      screen.getByLabelText("Ảnh chụp lỗi hoặc hư hỏng"),
      new File(["x"], "sai.jpg", { type: "image/jpeg" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }));
    expect(await screen.findByText(/chọn lần giao có hàng muốn trả/)).toBeInTheDocument();
  });
});

describe("OrderHelpCard on an order that may be returned", () => {
  it("says how to return, and leaves the button to the page title", () => {
    renderWithProviders(
      <OrderHelpCard
        order={orderDtoSchema.parse(delivered())}
        onCancel={() => undefined}
        mayCancel
        requestPending={false}
        returnable
      />,
    );
    expect(screen.getByText(/Gửi yêu cầu trả hàng kèm ảnh/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Yêu cầu trả hàng/ })).toBeNull();
  });
});

describe("OrderHeaderActions return button (under Đặt lại)", () => {
  const order = {
    orderId,
    orderNumber: "SO-20260910-900001",
    status: "DELIVERED",
    statusGroup: "DELIVERED",
  } as const;

  it("puts Yêu cầu trả hàng right under Đặt lại when the order may be returned", () => {
    renderWithProviders(
      <OrderHeaderActions order={order} returnHref={`/account/orders/${orderId}/return`} />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Đặt lại",
      "Yêu cầu trả hàng",
      "Nhắn về đơn này",
    ]);
    expect(
      screen.getByRole("link", { name: "Yêu cầu trả hàng cho đơn SO-20260910-900001" }),
    ).toHaveAttribute("href", `/account/orders/${orderId}/return`);
  });

  it("offers no return when the order takes none now", () => {
    renderWithProviders(<OrderHeaderActions order={order} returnHref={null} />);
    expect(screen.queryByRole("link", { name: /Yêu cầu trả hàng/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Đặt lại đơn/ })).toBeInTheDocument();
  });
});
