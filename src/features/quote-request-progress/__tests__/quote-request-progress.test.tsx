import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { getQuoteRequestProgress } from "../api";
import { QuoteRequestProgress } from "../components/quote-request-progress";
import { quoteRequestProgressDtoSchema } from "../schemas";
import { openQuoteOf, progressItems, stepDetail, stepLabel } from "../selectors";

const requestId = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";
const quoteId = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a6c";

/** QuoteRequestProgressResponse.Customer as Jackson writes it (non_null: nulls absent). */
const pricing = {
  requestId,
  requestStatus: "OPEN",
  steps: [
    {
      key: "SALES_REVIEW",
      state: "DONE",
      holder: { role: "SALES" },
      overdue: false,
      done: 3,
      total: 3,
    },
    {
      key: "TECHNICAL_REVIEW",
      state: "DONE",
      holder: { role: "PRODUCTION_COORDINATOR" },
      overdue: false,
      done: 3,
      total: 3,
    },
    {
      key: "PREPARING_QUOTE",
      state: "CURRENT",
      holder: { role: "SALES" },
      phase: "PRICING",
      since: "2026-12-15T03:00:00Z",
      overdue: false,
      done: 2,
      total: 3,
    },
    { key: "SENT", state: "TODO", holder: { role: "CUSTOMER" }, overdue: false },
    { key: "CUSTOMER_ANSWER", state: "TODO", holder: { role: "SALES" }, overdue: false },
  ],
};

const parse = (value: unknown) => quoteRequestProgressDtoSchema.parse(value);

function answer(handler: (url: string) => unknown) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return {
        data: { roles: ["CUSTOMER"], permissions: ["sales-quotes:READ"], dataScope: "OWN" },
      };
    }
    return { data: await handler(url) };
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("quote request progress: API and schema", () => {
  it("reads the customer's own endpoint and parses the BE shape", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: pricing });
    const result = await getQuoteRequestProgress(requestId);
    expect(get).toHaveBeenCalledWith(
      `/design-project-quote-requests/mine/${requestId}/progress`,
      {},
    );
    expect(result.steps[2]).toMatchObject({ key: "PREPARING_QUOTE", phase: "PRICING", done: 2 });
    expect(result.quoteId).toBeUndefined();
  });

  it("maps a key, state or phase this FE does not know to UNKNOWN instead of failing", () => {
    const parsed = parse({
      ...pricing,
      steps: [{ key: "NEW_STEP", state: "PAUSED", phase: "WAITING", overdue: true }],
    });
    expect(parsed.steps[0]).toMatchObject({ key: "UNKNOWN", state: "UNKNOWN", phase: "UNKNOWN" });
  });

  it("is a contract break when steps are missing", () => {
    expect(() => parse({ requestId, requestStatus: "OPEN" })).toThrow();
  });
});

describe("quote request progress: labels", () => {
  const steps = parse(pricing).steps;

  it("names the confirming, pricing and drafting phases of the quote (HOP-DONG-API 18/12 §7)", () => {
    expect(stepLabel({ ...steps[2]!, phase: "CONFIRMING" })).toBe("Đang chốt yêu cầu");
    expect(stepLabel(steps[2]!)).toBe("Đang tính giá");
    expect(stepLabel({ ...steps[2]!, holder: { role: "ACCOUNTANT" as const } })).toBe(
      "Đang tính giá",
    );
    expect(stepLabel({ ...steps[2]!, phase: "DRAFTING" })).toBe("Đang soạn báo giá");
    expect(stepLabel({ ...steps[2]!, state: "DONE", phase: undefined })).toBe("Đã soạn báo giá");
  });

  it("says a design is back with the customer when they hold the Sales step", () => {
    const back = { ...steps[0]!, state: "CURRENT" as const, holder: { role: "CUSTOMER" as const } };
    expect(stepLabel(back)).toBe("Chờ bạn sửa");
    expect(stepLabel({ ...back, holder: { role: "SALES" as const } })).toBe("Sale đang xem");
  });

  it("reads the customer's answer and the quote waiting for them", () => {
    expect(stepLabel({ ...steps[3]!, state: "CURRENT" })).toBe("Chờ bạn phản hồi");
    expect(stepLabel({ ...steps[4]!, state: "CURRENT", outcome: "ACCEPTED" })).toBe("Đã chấp nhận");
    expect(stepLabel({ ...steps[4]!, state: "CURRENT", outcome: "CHANGES_REQUESTED" })).toBe(
      "Đã yêu cầu sửa",
    );
  });

  it("puts the count and the time under the current step only", () => {
    expect(stepDetail(steps[2]!)).toBe("2/3 · từ 15/12/2026 10:00");
    expect(stepDetail(steps[0]!)).toBeNull();
  });

  it("counts the priced designs while pricing only, not while the quote is written", () => {
    const drafting = { ...steps[2]!, phase: "DRAFTING" as const, done: 3, total: 3 };
    expect(stepDetail(drafting)).toBe("từ 15/12/2026 10:00");
    const review = { ...steps[1]!, state: "CURRENT" as const, done: 1, total: 3 };
    expect(stepDetail(review)).toBe("1/3");
  });

  it("flags an overdue step and the customer's turn", () => {
    const items = progressItems(
      parse({
        ...pricing,
        steps: [
          { key: "TECHNICAL_REVIEW", state: "CURRENT", holder: { role: "SALES" }, overdue: true },
          { key: "SENT", state: "CURRENT", holder: { role: "CUSTOMER" }, overdue: false },
        ],
      }),
    );
    expect(items[0]).toMatchObject({ alert: true, emphasis: false, state: "current" });
    expect(items[1]).toMatchObject({ label: "Chờ bạn phản hồi", alert: false, emphasis: true });
  });

  it("says an expired quote has expired: no 'waiting for you', no emphasis, no overdue dot", () => {
    // BE QuoteRequestProgress.of: SENT current with overdue = the quote EXPIRED.
    const expired = parse({
      ...pricing,
      quoteId,
      quoteNumber: "QT-1",
      quoteStatus: "EXPIRED",
      steps: [{ key: "SENT", state: "CURRENT", holder: { role: "CUSTOMER" }, overdue: true }],
    });
    expect(progressItems(expired)[0]).toMatchObject({
      label: "Hết hiệu lực",
      emphasis: false,
      alert: false,
      state: "current",
    });
    expect(stepLabel(expired.steps[0]!)).toBe("Hết hiệu lực");
  });

  it("links the quote only while the request is open: a closed one links it beside its status", () => {
    expect(openQuoteOf(parse({ ...pricing, quoteId, quoteNumber: "QT-1" }))).toEqual({
      id: quoteId,
      number: "QT-1",
    });
    expect(openQuoteOf(parse({ ...pricing, requestStatus: "CLOSED", quoteId }))).toBeNull();
    expect(openQuoteOf(parse(pricing))).toBeNull();
  });
});

describe("quote request progress: component", () => {
  it("shows the five steps with the current one marked", async () => {
    answer(() => pricing);
    renderWithProviders(<QuoteRequestProgress requestId={requestId} />);
    const list = await screen.findByRole("list", { name: "Tiến độ yêu cầu báo giá" });
    expect(list.querySelectorAll("li")).toHaveLength(5);
    expect(screen.getByText("Đang tính giá").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("2/3 · từ 15/12/2026 10:00")).toBeInTheDocument();
  });

  it("gives the progress an anchor of its own request and scrolls to it once it has loaded", async () => {
    const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
    window.history.replaceState(null, "", `#quote-progress-${requestId}`);
    try {
      answer(() => pricing);
      renderWithProviders(<QuoteRequestProgress requestId={requestId} />);
      const list = await screen.findByRole("list", { name: "Tiến độ yêu cầu báo giá" });
      expect(list.closest(`#quote-progress-${requestId}`)).not.toBeNull();
      await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
    } finally {
      window.history.replaceState(null, "", "#");
    }
  });

  it("does not scroll when the page was opened for another anchor", async () => {
    const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
    answer(() => pricing);
    renderWithProviders(<QuoteRequestProgress requestId={requestId} />);
    await screen.findByRole("list", { name: "Tiến độ yêu cầu báo giá" });
    expect(scroll).not.toHaveBeenCalled();
  });

  it("shows nothing for a request the BE does not answer for (404)", async () => {
    const get = answer(() => {
      throw new ApiError(404, "NOT_FOUND", "Quote request not found");
    });
    const { container } = renderWithProviders(<QuoteRequestProgress requestId={requestId} />);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(expect.stringContaining("/progress"), expect.anything()),
    );
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("offers a retry after a failed read, and shows the steps once it works", async () => {
    let calls = 0;
    answer(() => {
      calls += 1;
      // A 4xx is not retried by the query itself, so the button is what reads it again.
      if (calls === 1) throw new ApiError(403, "FORBIDDEN", "Only a portal customer");
      return pricing;
    });
    renderWithProviders(<QuoteRequestProgress requestId={requestId} />);
    expect(
      await screen.findByText("Tài khoản của bạn không có quyền thực hiện thao tác này."),
    ).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Đang tính giá")).toBeInTheDocument();
  });

  it("shows nothing for an account without sales-quotes:READ", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [], dataScope: "OWN" },
    });
    const { container } = renderWithProviders(<QuoteRequestProgress requestId={requestId} />);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
