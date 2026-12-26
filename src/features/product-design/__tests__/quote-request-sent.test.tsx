import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { QuoteRequestSent } from "../components/quote-request-sent";

import { quoteRequest } from "./project-fixtures";

const request = quoteRequest();
const ITS_PAGE = `/account/quotes/requests/${request.projectId}/${request.id}`;

const at = (address: string) => window.history.replaceState(null, "", address);
afterEach(() => at("/"));

describe("QuoteRequestSent (UX round 3 K14)", () => {
  it("leads to the request's page and to the conversation of its project", () => {
    at("/design/projects");
    render(<QuoteRequestSent updated={false} request={request} />);
    expect(screen.getByRole("link", { name: "Xem yêu cầu" })).toHaveAttribute("href", ITS_PAGE);
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute(
      "href",
      expect.stringContaining(request.projectId),
    );
  });

  it("does not lead to the page it was changed on", () => {
    at(ITS_PAGE);
    render(<QuoteRequestSent updated request={request} />);
    expect(screen.getByText("Đã cập nhật yêu cầu.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Xem yêu cầu" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toBeInTheDocument();
  });

  it("offers neither to a customer who asked from a conversation", () => {
    at("/chat/c4a70000-0000-4000-8000-000000000001");
    render(<QuoteRequestSent updated={false} request={request} />);
    expect(
      screen.getByText("Đã gửi yêu cầu. Nhân viên kinh doanh sẽ trả lời trong phần chat."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("nor on the chat home", () => {
    at(`/chat?projectId=${request.projectId}`);
    render(<QuoteRequestSent updated request={request} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
