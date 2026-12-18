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

const progressHref = `/design/projects/${projectId}#quote-progress-${requestId}`;

describe("project quote request card: link to the request's own progress", () => {
  it("links an open request to its own anchor on the project page", () => {
    card({});
    expect(screen.getByRole("link", { name: "Xem tiến độ" })).toHaveAttribute("href", progressHref);
  });

  it("still tracks a request closed while its quote is drafted (CLOSED)", () => {
    // BE: drawing the quote up closes the request; the card names the quote only once it is sent.
    card({ status: "CLOSED", outcome: "CLOSED" });
    expect(screen.getByRole("link", { name: "Xem tiến độ" })).toHaveAttribute("href", progressHref);
  });

  it("follows a merged request to the progress of the quote it joined", () => {
    card({ status: "CLOSED", outcome: "MERGED" });
    expect(screen.getByRole("link", { name: "Xem tiến độ" })).toBeInTheDocument();
  });

  it("does not offer progress for a request a salesperson closed without a quote", () => {
    card({ status: "CLOSED", outcome: "CLOSED_BY_STAFF" });
    expect(screen.queryByRole("link", { name: "Xem tiến độ" })).not.toBeInTheDocument();
  });
});
