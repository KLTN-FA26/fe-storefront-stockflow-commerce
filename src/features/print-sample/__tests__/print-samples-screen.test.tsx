import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { PrintSamplesScreen } from "../components/print-samples-screen";
import {
  CUP,
  LID,
  OLD_ROUND_ID,
  ORDER_ID,
  ORDER_NUMBER,
  ROUND_ID,
  beSample,
  bePage,
  cupMedia,
  oldRound,
  waitingRound,
} from "./fixtures";

/** jsdom lays nothing out: a row asks for its photo once it is seen, and here it is seen at once. */
class SeenAtOnce {
  constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() {
    this.tell([{ isIntersecting: true }]);
  }
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  signIn();
  vi.stubGlobal("IntersectionObserver", SeenAtOnce);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

const base = "/customer/production-samples";

/** The BE as the page reads it: the list, one round, a link per photo, and the order the goods are of. */
function fakeBackend(sample: () => unknown = () => beSample()) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === `${base}/rounds`) return { data: bePage([sample()]) };
    if (url === `${base}/${ROUND_ID}` || url === `${base}/${OLD_ROUND_ID}`)
      return { data: sample() };
    if (url.includes("/view-url")) return { data: { url: "/print/product-cup-kraft.webp" } };
    if (url === `/orders/me/${ORDER_ID}`)
      return {
        data: {
          lines: [{ sku: "KH-CUP-12OZ", previewUrl: "/print/product-cup-paper-white.webp" }],
        },
      };
    if (url === `/orders/me/${ORDER_ID}/contract`) return { data: { freeSampleRounds: 2 } };
    throw new ApiError(404, "SAMPLE_ROUND_NOT_FOUND", `No fake route for ${url}`);
  });
}

const openRound = (round = ROUND_ID) =>
  renderWithProviders(<PrintSamplesScreen />, { searchParams: `?round=${round}` });

const cupOnly = (overrides: Record<string, unknown> = {}) =>
  waitingRound({
    pendingSkuCount: 1,
    media: cupMedia,
    skus: [
      {
        productionOrderLineId: CUP,
        sku: "KH-CUP-12OZ",
        name: "Ly giấy 12oz",
        answer: null,
        media: cupMedia,
        ...overrides,
      },
    ],
  });

describe("PrintSamplesScreen: the list", () => {
  it("shows what waits first, by its goods, with a way into its room", async () => {
    const get = fakeBackend();
    renderWithProviders(<PrintSamplesScreen />);
    const sample = await screen.findByRole("article", { name: "Ly giấy 12oz, Nắp ly 90mm" });
    expect(screen.getByText("Có 1 mẫu đang chờ Quý khách.")).toBeInTheDocument();
    expect(sample).toHaveTextContent(`Mẫu in lần 2 · ngày 02/12/2026Đơn ${ORDER_NUMBER}`);
    expect(within(sample).getByRole("link", { name: /^Xem và duyệt/ })).toHaveAttribute(
      "href",
      `/my-designs/print-samples?round=${ROUND_ID}`,
    );
    // One production order, one entry: the round before is in the room, not in the list.
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.queryByText("PO-20261125-0001")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      `${base}/rounds`,
      expect.objectContaining({ params: { page: 0, size: 10 } }),
    );
  });

  it("tells a sample that asks nothing by its state: what was approved, what is printed again", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url !== `${base}/rounds`) throw new ApiError(404, "NOT_FOUND", url);
      const approved = beSample(
        {
          ...cupOnly({ answer: "APPROVED", answeredAt: "2026-12-04T03:00:00Z" }),
          status: "APPROVED",
        },
        null,
      );
      const again = {
        ...beSample(undefined, null),
        productionOrderId: "5a3e9001-0000-4000-8000-000000000002",
        status: "SAMPLE_PENDING",
        rounds: [oldRound],
      };
      return { data: bePage([approved, again]) };
    });
    renderWithProviders(<PrintSamplesScreen />);
    const [first, second] = await screen.findAllByRole("article");
    expect(screen.getByText("Không có mẫu nào đang chờ Quý khách.")).toBeInTheDocument();
    expect(first).toHaveTextContent("Đã duyệtNgày 04/12/2026 · đang in hàng loạt");
    expect(second).toHaveTextContent("Đã yêu cầu in lạiMàu nhạt");
    expect(screen.queryByRole("link", { name: /^Xem và duyệt/ })).not.toBeInTheDocument();
  });

  it("says what to expect when there is no sample yet", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: bePage([]) });
    renderWithProviders(<PrintSamplesScreen />);
    expect(await screen.findByText("Quý khách chưa có mẫu in nào")).toBeInTheDocument();
  });

  it("offers another try when the list cannot be read", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(api, "get").mockRejectedValue(new ApiError(400, "BAD", "Hỏng"));
    renderWithProviders(<PrintSamplesScreen />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được mẫu in");
    get.mockResolvedValue({ data: bePage([]) });
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Quý khách chưa có mẫu in nào")).toBeInTheDocument();
  });
});

describe("PrintSamplesScreen: one round (?round=)", () => {
  it("opens the room straight from the link: the goods to answer, their photos, the general ones apart", async () => {
    fakeBackend();
    openRound();
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Mẫu in lần 2");
    const stage = screen.getByRole("group", { name: "Ảnh mẫu: Ly giấy 12oz" });
    const own = within(stage).getByRole("list", { name: "Ảnh của mặt hàng" });
    expect(within(own).getAllByRole("button", { name: /^Xem (Ảnh|Video)/ })).toHaveLength(3);
    const general = within(stage).getByRole("list", { name: "Ảnh chung" });
    expect(within(general).getAllByRole("button")).toHaveLength(1);
    // K12: the round names its order by the number the BE sends (SampleResponse.salesOrderNumber).
    expect(screen.getByRole("link", { name: `Đơn ${ORDER_NUMBER}` })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
    expect(screen.getByText("Mẫu thật gửi ngày 03/12/2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Duyệt mẫu in" })).toHaveAttribute(
      "href",
      "/my-designs/print-samples",
    );
  });

  it("names no order when the BE could not read its number, and still links to it", async () => {
    fakeBackend(() => ({ ...beSample(), salesOrderNumber: null }));
    openRound();
    expect(await screen.findByRole("link", { name: "Xem đơn hàng" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
  });

  it("recalls what the customer wrote on the round before, and links to it", async () => {
    fakeBackend();
    openRound();
    const cup = await screen.findByRole("region", { name: "Ly giấy 12oz" });
    expect(cup).toHaveTextContent("Lần 1 Quý khách ghi: Màu nhạt");
    expect(screen.getByRole("link", { name: "Mẫu in lần 1" })).toHaveAttribute(
      "href",
      `/my-designs/print-samples?round=${OLD_ROUND_ID}`,
    );
  });

  it("holds the sample against the approved design on demand", async () => {
    const user = userEvent.setup();
    fakeBackend();
    openRound();
    const against = await screen.findByRole("button", { name: "Thiết kế đã duyệt" });
    expect(against).toHaveAttribute("aria-pressed", "false");
    await user.click(against);
    expect(against).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Phóng to Thiết kế đã duyệt" })).toBeInTheDocument();
    await user.click(against);
    expect(
      screen.queryByRole("button", { name: "Phóng to Thiết kế đã duyệt" }),
    ).not.toBeInTheDocument();
  });

  it("goes through the photos with the arrow keys, the focus staying on the picture", async () => {
    const user = userEvent.setup();
    fakeBackend();
    openRound();
    const picture = await screen.findByRole("button", { name: "Phóng to Ảnh 1 · Ly giấy 12oz" });
    picture.focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Phóng to Ảnh 2 · Ly giấy 12oz" })).toHaveFocus();
    await within(picture).findByRole("img", { name: "Ảnh 2 · Ly giấy 12oz" });
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "Phóng to Ảnh 1 · Ly giấy 12oz" })).toHaveFocus();
  });

  it("requires a note for a reprint, then reads the answers back and sends all of them at once", async () => {
    const user = userEvent.setup();
    fakeBackend();
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: beSample(
        waitingRound({
          status: "REPRINT_REQUESTED",
          pendingSkuCount: 0,
          skus: [
            { productionOrderLineId: CUP, name: "Ly giấy 12oz", answer: "APPROVED" },
            {
              productionOrderLineId: LID,
              name: "Nắp ly 90mm",
              answer: "REPRINT_REQUESTED",
              note: "Logo đậm hơn",
            },
          ],
        }),
        null,
      ),
    });
    openRound();
    const cup = await screen.findByRole("region", { name: "Ly giấy 12oz" });
    const lid = screen.getByRole("region", { name: "Nắp ly 90mm" });
    expect(screen.queryByRole("button", { name: /^Gửi trả lời/ })).not.toBeInTheDocument();
    await user.click(within(cup).getByRole("button", { name: "Duyệt mẫu" }));
    // The next of the goods comes up by itself, its photos with it.
    expect(cup).toHaveTextContent("Duyệt");
    expect(screen.getByRole("group", { name: "Ảnh mẫu: Nắp ly 90mm" })).toBeInTheDocument();
    await user.click(within(lid).getByRole("button", { name: "Yêu cầu in lại" }));
    await user.click(screen.getByRole("button", { name: /^Gửi trả lời/ }));
    expect(await within(lid).findByText("Vui lòng ghi rõ điểm cần in lại.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.type(within(lid).getByLabelText(/Điểm cần in lại/), "Logo đậm hơn");
    await user.click(screen.getByRole("button", { name: /^Gửi trả lời/ }));
    const dialog = await screen.findByRole("dialog", { name: "Gửi trả lời mẫu in?" });
    const [first, second] = within(dialog).getAllByRole("listitem");
    expect(first).toHaveTextContent("Ly giấy 12ozDuyệt");
    expect(second).toHaveTextContent("Nắp ly 90mmIn lạiLogo đậm hơn");
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Gửi trả lời" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(`${base}/${ROUND_ID}/answers`, {
      answers: [
        { productionOrderLineId: CUP, answer: "APPROVED" },
        { productionOrderLineId: LID, answer: "REPRINT_REQUESTED", note: "Logo đậm hơn" },
      ],
    });
  });

  it("sends the answers given so far and says what still waits", async () => {
    const user = userEvent.setup();
    fakeBackend();
    openRound();
    const cup = await screen.findByRole("region", { name: "Ly giấy 12oz" });
    await user.click(within(cup).getByRole("button", { name: "Duyệt mẫu" }));
    await user.click(screen.getByRole("button", { name: "Gửi trả lời 1/2 mặt hàng" }));
    const dialog = await screen.findByRole("dialog", { name: "Gửi trả lời mẫu in?" });
    expect(dialog).toHaveTextContent("1 mặt hàng chưa trả lời vẫn chờ Quý khách.");
  });

  it("asks once more before the only SKU is approved, and forgets the answer when it is not sent", async () => {
    const user = userEvent.setup();
    fakeBackend(() => beSample(cupOnly()));
    openRound();
    await user.click(await screen.findByRole("button", { name: "Duyệt mẫu" }));
    const dialog = await screen.findByRole("dialog", { name: "Duyệt mẫu in này?" });
    expect(dialog).toHaveTextContent("Chúng tôi sẽ in hàng loạt theo mẫu này.");
    await user.click(within(dialog).getByRole("button", { name: "Xem lại" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Duyệt mẫu" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("starts the note with the reasons picked and names the free samples of the contract", async () => {
    const user = userEvent.setup();
    fakeBackend(() => beSample(cupOnly()));
    openRound();
    await user.click(await screen.findByRole("button", { name: "Yêu cầu in lại" }));
    await user.click(screen.getByRole("button", { name: "Màu chưa đúng" }));
    const note = screen.getByLabelText(/Điểm cần in lại/);
    expect(note).toHaveFocus();
    expect(note).toHaveValue("Màu chưa đúng: ");
    expect(await screen.findByText(/^Hợp đồng có 2 lần in mẫu miễn phí/)).toBeInTheDocument();
    await user.type(note, "đỏ cần sẫm hơn");
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu in lại" }));
    const dialog = await screen.findByRole("dialog", { name: "Gửi trả lời mẫu in?" });
    expect(dialog).toHaveTextContent("Màu chưa đúng: đỏ cần sẫm hơn");
  });

  it("shows an approved round as done and says it is being printed", async () => {
    fakeBackend(() =>
      beSample(
        {
          ...cupOnly({ answer: "APPROVED", answeredAt: "2026-12-04T03:00:00Z" }),
          status: "APPROVED",
          pendingSkuCount: 0,
        },
        null,
      ),
    );
    openRound();
    const state = await screen.findByRole("status", { name: "" });
    expect(state).toHaveTextContent("Đã duyệtQuý khách trả lời ngày 04/12/2026Đang in hàng loạt.");
    expect(screen.queryByRole("button", { name: "Duyệt mẫu" })).not.toBeInTheDocument();
  });

  it("says once that all of the goods were approved, and of each its own day only where they differ", async () => {
    const approved = (cupDay: string, lidDay: string) => {
      const days = [cupDay, lidDay];
      const skus = waitingRound().skus.map((sku, at) => ({
        ...sku,
        answer: "APPROVED",
        answeredAt: days[at],
      }));
      return beSample(waitingRound({ status: "APPROVED", pendingSkuCount: 0, skus }), null);
    };
    fakeBackend(() => approved("2026-12-04T03:00:00Z", "2026-12-04T09:00:00Z"));
    const { unmount } = openRound();
    expect(await screen.findByRole("region", { name: "Nắp ly 90mm" })).toHaveTextContent(
      /^Nắp ly 90mm$/,
    );
    expect(screen.getAllByText(/^Đã duyệt/)).toHaveLength(1);
    unmount();

    fakeBackend(() => approved("2026-12-04T03:00:00Z", "2026-12-05T03:00:00Z"));
    openRound();
    expect(await screen.findByRole("region", { name: "Nắp ly 90mm" })).toHaveTextContent(
      "Đã duyệt ngày 05/12/2026",
    );
  });

  it("leads from a round that was sent back to the one that took its place", async () => {
    fakeBackend();
    openRound(OLD_ROUND_ID);
    expect(await screen.findByText("Đã yêu cầu in lại")).toBeInTheDocument();
    expect(screen.getByText("Màu nhạt")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem và duyệt lần 2" })).toHaveAttribute(
      "href",
      `/my-designs/print-samples?round=${ROUND_ID}`,
    );
    expect(screen.queryByRole("button", { name: "Duyệt mẫu" })).not.toBeInTheDocument();
  });

  it("asks for no answer while the sample has no photo", async () => {
    fakeBackend(() =>
      beSample({ ...cupOnly({ media: [] }), media: [], status: "NEEDS_MEDIA" }, ROUND_ID),
    );
    openRound();
    expect(await screen.findByText("Chúng tôi đang chụp ảnh mẫu")).toBeInTheDocument();
    // Its photos are being taken: it is not said beside that to be still in print.
    expect(screen.getByText("Có ảnh, Quý khách duyệt tại trang này.")).toBeInTheDocument();
    expect(screen.queryByText(/đang in mẫu/)).not.toBeInTheDocument();
    // The design stands in for it, under its own name: nobody takes it for the sample.
    expect(await screen.findByText("Thiết kế đã duyệt")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem toàn màn hình" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Duyệt mẫu" })).not.toBeInTheDocument();
  });

  it("says a round of another customer (404) cannot be found, and leads back to the list", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(404, "SAMPLE_ROUND_NOT_FOUND", "No round"));
    openRound();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Đường dẫn có thể không đúng, hoặc mẫu không thuộc tài khoản của Quý khách.",
    );
    expect(screen.getByRole("link", { name: "Duyệt mẫu in" })).toHaveAttribute(
      "href",
      "/my-designs/print-samples",
    );
  });
});

describe("Sample gallery", () => {
  it("opens over the whole window at the photo looked at, moves on, looks closer and closes", async () => {
    const user = userEvent.setup();
    fakeBackend();
    openRound();
    // K12: a tile says what it shows, not the uploaded file's name.
    await user.click(await screen.findByRole("button", { name: "Xem Ảnh 2 · Ly giấy 12oz" }));
    expect(screen.queryByRole("button", { name: /ly-mat-sau\.jpg/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xem toàn màn hình" }));
    const gallery = await screen.findByRole("dialog", { name: "Ảnh mẫu: Ly giấy 12oz" });
    expect(gallery).toHaveTextContent("2/4");
    await user.click(within(gallery).getByRole("button", { name: "Ảnh sau" }));
    expect(gallery).toHaveTextContent("Video 3 · Ly giấy 12oz");
    expect(within(gallery).queryByRole("button", { name: "Phóng to" })).not.toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(gallery).toHaveTextContent("Ảnh 1 · Ảnh chung");
    await user.keyboard("{ArrowRight}");
    expect(gallery).toHaveTextContent("1/4");
    await user.click(within(gallery).getByRole("button", { name: "Phóng to" }));
    expect(within(gallery).getByRole("button", { name: "Thu nhỏ" })).toBeEnabled();
    await user.click(within(gallery).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
