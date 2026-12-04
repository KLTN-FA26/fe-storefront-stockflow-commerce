import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { QuoteRequestSent } from "../components/quote-request-sent";

const PROJECT = "5a1e3300-0000-4000-8000-000000000001";

afterEach(() => window.history.replaceState(null, "", "/"));

describe("QuoteRequestSent (UX round 3 K14)", () => {
  it("offers Chat với Sale on the project's conversation when asked outside the chat", () => {
    window.history.replaceState(null, "", "/my-designs/projects");
    render(<QuoteRequestSent updated={false} projectId={PROJECT} />);
    expect(screen.getByRole("link", { name: "Chat với Sale" })).toHaveAttribute(
      "href",
      expect.stringContaining(PROJECT),
    );
  });

  it("offers no Chat với Sale when the customer asked from a conversation", () => {
    window.history.replaceState(null, "", "/chat/c4a70000-0000-4000-8000-000000000001");
    render(<QuoteRequestSent updated={false} projectId={PROJECT} />);
    expect(screen.getByText("Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Chat với Sale" })).not.toBeInTheDocument();
  });

  it("offers none on the chat home either", () => {
    window.history.replaceState(null, "", `/chat?projectId=${PROJECT}`);
    render(<QuoteRequestSent updated projectId={PROJECT} />);
    expect(screen.queryByRole("link", { name: "Chat với Sale" })).not.toBeInTheDocument();
  });
});
