import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { sampleCardPayloadSchema } from "../card-payloads";
import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import { sampleCardTitle } from "../thread-facts";
import { CONVERSATION_ID, cardMessageJson } from "./fixtures";

const ROUND_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CUP = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const media = (id: string, fileName: string, video = false) => ({
  id,
  fileName,
  contentType: video ? "video/mp4" : "image/jpeg",
  video,
});

/** BE `SampleRoundCards.Card` since D137: SKUs grouped with their photos and answers. */
const perSkuPayload = (lidAnswer: string | null = null) => ({
  roundId: ROUND_ID,
  roundNo: 2,
  productionOrderCode: "PO-20261120-0001",
  status: "WAITING",
  openedAt: "2026-12-02T03:00:00Z",
  skus: [
    {
      productionOrderLineId: CUP,
      sku: "KH-CUP-12OZ",
      name: "Ly giấy 12oz",
      media: [media("m-1", "a.jpg"), media("m-2", "b.jpg"), media("m-3", "c.mp4", true)],
      answer: null,
    },
    {
      productionOrderLineId: LID,
      sku: "KH-LID-90",
      name: "Nắp ly 90mm",
      media: [media("m-4", "d.jpg")],
      answer: lidAnswer,
      note: lidAnswer ? "Logo đậm hơn" : null,
    },
  ],
  media: [
    media("m-1", "a.jpg"),
    media("m-2", "b.jpg"),
    media("m-3", "c.mp4", true),
    media("m-4", "d.jpg"),
    media("m-9", "chung.jpg"),
  ],
});

function renderCard(payload: Record<string, unknown>, card: Record<string, unknown> = {}) {
  const message = chatMessageDtoSchema.parse(
    cardMessageJson("SAMPLE_APPROVAL", payload, {
      customerActions: ["APPROVE", "REQUEST_REPRINT"],
      ...card,
    }),
  );
  return renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct />,
  );
}

beforeEach(() => {
  vi.spyOn(api, "get").mockResolvedValue({ data: { url: "/stockflowcommerce-icon.svg" } });
});
afterEach(() => vi.restoreAllMocks());

describe("SAMPLE_APPROVAL card, per SKU (D137)", () => {
  it("shows each SKU with its thumbnails, the general photos apart, and opens the samples page at the round", async () => {
    renderCard(perSkuPayload("REPRINT_REQUESTED"));
    const card = screen.getByRole("region", { name: /Duyệt mẫu in/ });
    expect(within(card).getByText("Ly giấy 12oz")).toBeInTheDocument();
    expect(within(card).getByText("KH-CUP-12OZ")).toBeInTheDocument();
    expect(within(card).getByRole("list", { name: "Ảnh mẫu: Ly giấy 12oz" })).toBeInTheDocument();
    expect(within(card).getAllByRole("button", { name: /^Mở / })).toHaveLength(5);
    expect(within(card).getByText("Ảnh chung")).toBeInTheDocument();
    // The answered SKU shows its answer and note; only the waiting one offers buttons.
    expect(within(card).getByText("Đã yêu cầu in lại")).toBeInTheDocument();
    expect(within(card).getByText(/Logo đậm hơn/)).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: "Duyệt Nắp ly 90mm" }),
    ).not.toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Duyệt Ly giấy 12oz" })).toBeInTheDocument();
    // No whole-round buttons on a card that names its SKU lines.
    expect(within(card).queryByRole("button", { name: "In lại mẫu" })).not.toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Xem và duyệt mẫu" })).toHaveAttribute(
      "href",
      `/my-designs/print-samples?round=${ROUND_ID}`,
    );
    expect(card).not.toHaveTextContent("PO-20261120-0001");
    await waitFor(() => expect(api.get).toHaveBeenCalled());
  });

  it("approves one SKU after confirming, naming its line", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: cardMessageJson("SAMPLE_APPROVAL", perSkuPayload()),
    });
    renderCard(perSkuPayload());
    await user.click(screen.getByRole("button", { name: "Duyệt Ly giấy 12oz" }));
    const dialog = await screen.findByRole("dialog", { name: "Duyệt mẫu Ly giấy 12oz?" });
    await user.click(within(dialog).getByRole("button", { name: "Duyệt mẫu" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toEqual({ action: "APPROVE", productionOrderLineId: CUP });
  });

  it("asks a reprint of one SKU with its required note", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: cardMessageJson("SAMPLE_APPROVAL", perSkuPayload()),
    });
    renderCard(perSkuPayload());
    await user.click(screen.getByRole("button", { name: "In lại Nắp ly 90mm" }));
    await screen.findByRole("dialog", { name: "Yêu cầu in lại Nắp ly 90mm" });
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu in lại" }));
    expect(await screen.findByText("Vui lòng ghi rõ điểm cần in lại.")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Điểm cần in lại/), "Chữ to hơn");
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu in lại" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toEqual({
      action: "REQUEST_REPRINT",
      note: "Chữ to hơn",
      productionOrderLineId: LID,
    });
  });

  it("still reads an old card whose SKUs are plain codes, answered as one round", () => {
    renderCard({ ...perSkuPayload(), skus: ["KH-DEMO-CUP-01", 42], media: [] });
    expect(screen.getByRole("heading", { name: "KH-DEMO-CUP-01 · lần 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Duyệt mẫu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "In lại mẫu" })).toBeInTheDocument();
  });
});

describe("sampleCardTitle: SKU objects name their goods (D137)", () => {
  it("titles the card by the SKUs' names, in words, before any code", () => {
    const payload = sampleCardPayloadSchema.parse(perSkuPayload());
    expect(sampleCardTitle(payload)).toEqual({
      title: "Ly giấy 12oz, Nắp ly 90mm · lần 2",
      named: true,
    });
  });

  it("falls back to the codes, set as codes, when no SKU is named", () => {
    const payload = sampleCardPayloadSchema.parse({
      ...perSkuPayload(),
      skus: ["KH-CUP-12OZ", { productionOrderLineId: LID, sku: "KH-LID-90", media: [] }],
    });
    expect(sampleCardTitle(payload)).toEqual({
      title: "KH-CUP-12OZ, KH-LID-90 · lần 2",
      named: false,
    });
  });
});

it("hides answers for a SKU with no own media even with general photos", () => {
  const payload = perSkuPayload();
  const first = payload.skus[0];
  if (!first) throw Error("SKU missing");
  first.media = [];
  renderCard(payload);
  expect(screen.queryByRole("button", { name: "Duyệt Ly giấy 12oz" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "In lại Ly giấy 12oz" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Duyệt Nắp ly 90mm" })).toBeInTheDocument();
});
it("NEEDS_MEDIA shows a waiting label and no answers even with stale actions", () => {
  renderCard({ ...perSkuPayload(), status: "NEEDS_MEDIA" });
  expect(screen.getByText("Đang chờ ảnh mẫu")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Duyệt / })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^In lại / })).not.toBeInTheDocument();
});
