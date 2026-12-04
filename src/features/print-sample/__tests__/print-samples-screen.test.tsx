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
  ORDER_ID,
  ORDER_NUMBER,
  ROUND_ID,
  beSample,
  bePage,
  waitingRound,
} from "./fixtures";

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const base = "/customer/production-samples";

/** The BE as the page reads it: the list, one round, and a link per photo. */
function fakeBackend(sample: () => unknown = () => beSample()) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === `${base}/rounds`) return { data: bePage([sample()]) };
    if (url === `${base}/${ROUND_ID}`) return { data: sample() };
    if (url.includes("/view-url")) return { data: { url: "/stockflowcommerce-icon.svg" } };
    throw new ApiError(404, "SAMPLE_ROUND_NOT_FOUND", `No fake route for ${url}`);
  });
}

const openRound = () =>
  renderWithProviders(<PrintSamplesScreen />, { searchParams: `?round=${ROUND_ID}` });

describe("PrintSamplesScreen — the list", () => {
  it("shows the waiting round first with its products and a link that opens it", async () => {
    const get = fakeBackend();
    renderWithProviders(<PrintSamplesScreen />);
    const row = await screen.findByRole("article", { name: "Mẫu in lần 2" });
    expect(within(row).getByText("Chờ bạn duyệt")).toBeInTheDocument();
    expect(within(row).getByText(new RegExp(`Cho đơn ${ORDER_NUMBER}`))).toBeInTheDocument();
    expect(within(row).getByText("Ly giấy 12oz, Nắp ly 90mm")).toBeInTheDocument();
    expect(within(row).getByText("Còn 2 sản phẩm chờ bạn trả lời")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Xem và duyệt mẫu" })).toHaveAttribute(
      "href",
      `/my-designs/print-samples?round=${ROUND_ID}`,
    );
    const older = screen.getByRole("article", { name: "Mẫu in lần 1" });
    expect(within(older).getByRole("link", { name: "Xem mẫu" })).toBeInTheDocument();
    expect(screen.queryByText("PO-20261125-0001")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      `${base}/rounds`,
      expect.objectContaining({ params: { page: 0, size: 10 } }),
    );
  });

  it("says what to expect when there is no sample yet", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: bePage([]) });
    renderWithProviders(<PrintSamplesScreen />);
    expect(await screen.findByText("Chưa có mẫu in nào")).toBeInTheDocument();
  });
});

describe("PrintSamplesScreen — one round (?round=)", () => {
  it("opens the round straight from the link: a block per SKU with its photos, the general photos apart", async () => {
    fakeBackend();
    openRound();
    const cup = await screen.findByRole("region", { name: "Ly giấy 12oz" });
    expect(within(cup).getByText("KH-CUP-12OZ")).toBeInTheDocument();
    expect(within(cup).getAllByRole("button", { name: /^Mở / })).toHaveLength(3);
    expect(screen.getByRole("region", { name: "Ảnh chung" })).toBeInTheDocument();
    // K12: the round names its order by the number the BE sends (SampleResponse.salesOrderNumber).
    expect(screen.getByText(new RegExp(`Cho đơn ${ORDER_NUMBER}`))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `Xem đơn ${ORDER_NUMBER}` })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
  });

  it("names no order when the BE could not read its number, and still links to it", async () => {
    fakeBackend(() => ({ ...beSample(), salesOrderNumber: null }));
    openRound();
    expect(await screen.findByRole("link", { name: "Xem đơn hàng" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
    expect(screen.queryByText(/Cho đơn/)).not.toBeInTheDocument();
  });

  it("requires a note for a reprint, then confirms 'Duyệt: …, In lại: …' and sends all answers at once", async () => {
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
    const send = screen.getByRole("button", { name: "Gửi trả lời" });
    expect(send).toBeDisabled();
    await user.click(within(cup).getByRole("button", { name: "Duyệt mẫu" }));
    await user.click(within(lid).getByRole("button", { name: "Yêu cầu in lại" }));
    await user.click(send);
    expect(await within(lid).findByText("Vui lòng ghi rõ điểm cần in lại.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.type(within(lid).getByLabelText(/Điểm cần in lại/), "Logo đậm hơn");
    await user.click(send);
    const dialog = await screen.findByRole("dialog", { name: "Gửi trả lời mẫu in?" });
    expect(dialog).toHaveTextContent("Duyệt:Ly giấy 12oz");
    expect(dialog).toHaveTextContent("In lại:Nắp ly 90mm");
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

  it("shows answered SKUs as done and says mass printing starts once everything is approved", async () => {
    fakeBackend(() =>
      beSample(
        waitingRound({
          status: "APPROVED",
          pendingSkuCount: 0,
          skus: [
            { productionOrderLineId: CUP, name: "Ly giấy 12oz", answer: "APPROVED", media: [] },
          ],
        }),
        null,
      ),
    );
    openRound();
    const cup = await screen.findByRole("region", { name: "Ly giấy 12oz" });
    expect(within(cup).getByText("Đã duyệt")).toBeInTheDocument();
    expect(within(cup).queryByRole("button", { name: "Duyệt mẫu" })).not.toBeInTheDocument();
    expect(
      screen.getByText("Đơn vị sản xuất bắt đầu in hàng loạt.", { exact: false }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gửi trả lời" })).not.toBeInTheDocument();
  });

  it("says a round of another customer (404) cannot be found, and goes back to the list", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(404, "SAMPLE_ROUND_NOT_FOUND", "No round"));
    openRound();
    expect(
      await screen.findByText(
        "Không tìm thấy lần mẫu in này, hoặc mẫu không thuộc tài khoản của bạn.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tất cả mẫu in" })).toBeInTheDocument();
  });
});

describe("Sample gallery", () => {
  it("opens full screen at the photo clicked, moves next / previous, zooms and closes", async () => {
    const user = userEvent.setup();
    fakeBackend();
    openRound();
    const cup = await screen.findByRole("region", { name: "Ly giấy 12oz" });
    // K12: a tile says what it shows, not the uploaded file's name.
    expect(within(cup).queryByRole("button", { name: /ly-mat-sau\.jpg/ })).not.toBeInTheDocument();
    await user.click(within(cup).getByRole("button", { name: "Mở Ảnh 2 · Ly giấy 12oz" }));
    const gallery = await screen.findByRole("dialog", { name: "Ảnh mẫu: Ly giấy 12oz" });
    expect(gallery).toHaveTextContent("2/3");
    await user.click(within(gallery).getByRole("button", { name: "Ảnh sau" }));
    expect(gallery).toHaveTextContent("Video 3 · Ly giấy 12oz");
    expect(within(gallery).queryByRole("button", { name: "Phóng to" })).not.toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(gallery).toHaveTextContent("1/3");
    const zoomIn = within(gallery).getByRole("button", { name: "Phóng to" });
    await user.click(zoomIn);
    expect(within(gallery).getByRole("button", { name: "Thu nhỏ" })).toBeEnabled();
    await user.click(within(gallery).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
