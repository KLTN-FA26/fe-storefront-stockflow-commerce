import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { ProjectQuoteRequestCard } from "../components/cards/quote-request-card";
import { projectQuoteRequestPayloadSchema } from "../request-quote-payloads";

const requestId = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";
const projectId = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a7d";

function card(fields: Record<string, unknown>) {
  const payload = projectQuoteRequestPayloadSchema.parse({
    scope: "PROJECT",
    requestId,
    projectId,
    projectName: "Bộ ly",
    status: "OPEN",
    lines: [],
    ...fields,
  });
  renderWithProviders(<ProjectQuoteRequestCard payload={payload} />);
}

/** The request's own page, among the customer's orders. */
const requestHref = `/account/quotes/requests/${projectId}/${requestId}`;
const wayOn = (name: string) => screen.getByRole("link", { name });

describe("the card of a quote request leads to where it is followed: among the orders, never the design project", () => {
  it("follows an open request on its own page", () => {
    card({});
    expect(wayOn("Xem tiến độ")).toHaveAttribute("href", requestHref);
  });

  it("still follows one closed by our beginning its quote, and does not call it closed", () => {
    // BE: confirming the request closes it; the card names no quote until one is drawn up.
    card({ status: "CLOSED", outcome: "QUOTED" });
    expect(wayOn("Xem tiến độ")).toHaveAttribute("href", requestHref);
    expect(screen.getByText("Đang soạn báo giá")).toBeInTheDocument();
    expect(screen.queryByText("Đã đóng")).toBeNull();
  });

  it("never goes straight to the quote the card names: it does so before the customer may open it", () => {
    // BE `QuoteDrawnFromRequest`: the draft's id. The request's page goes on to the quote once it was sent.
    const quoteId = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a9f";
    card({ status: "CLOSED", outcome: "QUOTED", quoteId, quoteNumber: "QT-1" });
    expect(wayOn("Xem tiến độ")).toHaveAttribute("href", requestHref);
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("follows a merged request to the progress of the quote it joined", () => {
    card({ status: "CLOSED", outcome: "MERGED" });
    expect(wayOn("Xem tiến độ")).toHaveAttribute("href", requestHref);
  });

  it.each([
    ["a salesperson closed without a quote", "CLOSED_BY_STAFF"],
    ["the customer took back", "CLOSED"],
  ])("has no progress to tell of one %s, only what was asked", (_, outcome) => {
    card({ status: "CLOSED", outcome });
    expect(wayOn("Xem yêu cầu")).toHaveAttribute("href", requestHref);
    expect(screen.queryByRole("link", { name: "Xem tiến độ" })).not.toBeInTheDocument();
  });
});
