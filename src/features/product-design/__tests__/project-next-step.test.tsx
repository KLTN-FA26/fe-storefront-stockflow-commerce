import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { ProjectCover } from "../components/project-cover";
import { ProjectNextStep } from "../components/project-next-step";
import { projectStanding } from "../components/project-standing";
import { design, ids, returnedDto } from "./fixtures";
import { project } from "./project-fixtures";

import type { QuoteSaid } from "../components/project-cover-standing";
import type { Design, ProjectQuoteRequest } from "../types";

// The cover of a project (UI/UX 27/11, sf-12): the way "Thiết kế, Duyệt, Báo giá" with the step it stands at, one
// sentence, and at most one solid button for it, never a row of locked ones.

const id = (n: number) => `7c1f0a00-0000-4000-8000-0000000002${10 + n}`;

const request = (over: Partial<ProjectQuoteRequest> = {}): ProjectQuoteRequest => ({
  id: "9a000000-0000-4000-8000-000000000001",
  projectId: ids.project,
  projectName: "Bộ ly quán Hoa",
  status: "OPEN",
  version: 0,
  approvedCount: 0,
  lineCount: 0,
  requestedAt: "2026-11-26T08:00:00Z",
  lines: [],
  ...over,
});

const lineOf = ({ id: designId, name }: Design): ProjectQuoteRequest["lines"][number] => ({
  designId,
  designName: name,
  designStatus: "APPROVED",
  cartons: 10,
});

const allowed = { allowed: true };

function renderCover(
  designs: readonly Design[],
  {
    requests = [],
    over = {},
    ...step
  }: {
    requests?: ProjectQuoteRequest[];
    over?: Record<string, unknown>;
  } & Partial<Omit<Parameters<typeof ProjectNextStep>[0], "standing">> = {},
) {
  const held = project(over);
  const standing = projectStanding(held, designs, requests);
  return renderWithProviders(
    <ProjectCover
      project={held}
      designs={designs}
      standing={standing}
      closeGate={allowed}
      next={
        <ProjectNextStep
          standing={standing}
          createGate={allowed}
          mayAsk
          askReady
          onCreate={vi.fn()}
          onAsk={vi.fn()}
          {...step}
        />
      }
    />,
  );
}

const current = () =>
  within(screen.getByRole("list", { name: "Các bước của dự án" })).getByRole("listitem", {
    current: "step",
  }).textContent;

/** What the cover offers besides the way back, the pencil, the chat and the dots. */
const steps = () =>
  [...screen.queryAllByRole("button"), ...screen.queryAllByRole("link")]
    .map((element) => element.getAttribute("aria-label") ?? element.textContent)
    .filter((name) => !/^(Dự án thiết kế|Sửa tên và mô tả|Nhắn về|Thao tác khác)/.test(name ?? ""));

describe("the cover of a project and its next step", () => {
  it("starts at Thiết kế, and picks the first product", async () => {
    const onCreate = vi.fn();
    renderCover([], { onCreate });
    expect(current()).toMatch(/Thiết kế$/);
    expect(screen.getByRole("heading", { name: "Chưa có bản thiết kế" })).toBeInTheDocument();
    expect(steps()).toEqual(["Chọn sản phẩm để bắt đầu"]);
    await userEvent.click(screen.getByRole("button", { name: "Chọn sản phẩm để bắt đầu" }));
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it("says why a design cannot be made here (a phone), without a locked button", () => {
    renderCover([], { createGate: { allowed: false, reason: "Tạo bản thiết kế trên máy tính" } });
    expect(screen.getByText("Tạo bản thiết kế trên máy tính")).toBeInTheDocument();
    expect(steps()).toEqual([]);
  });

  it("tells how to send once there is a draft, one alone included (BR-19, 2026-12-01)", () => {
    renderCover([design({ id: id(1), status: "DRAFT" })]);
    expect(current()).toMatch(/Thiết kế$/);
    expect(screen.getByText(/mở bản nháp rồi bấm “Gửi duyệt”/)).toBeInTheDocument();
    expect(steps()).toEqual(["Thiết kế tiếp"]);
    expect(screen.getByRole("link", { name: "Thiết kế tiếp" })).toHaveAttribute(
      "href",
      `/design/${id(1)}`,
    );
  });

  it("puts a design sent back first, with its reason", () => {
    renderCover([
      design({ id: id(1), status: "DRAFT" }),
      design(returnedDto({ id: id(2), name: "Ly lạnh" })),
    ]);
    expect(screen.getByRole("heading", { name: "Cần sửa 1 bản" })).toBeInTheDocument();
    expect(screen.getByText("Ly lạnh: Logo bị mờ, hãy dùng ảnh rõ hơn")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sửa bản thiết kế" })).toHaveAttribute(
      "href",
      `/design/${id(2)}`,
    );
  });

  it("marks Thiết kế done while we review, and asks nothing", () => {
    renderCover([design({ status: "PENDING_REVIEW" })]);
    expect(current()).toMatch(/Duyệt$/);
    expect(screen.getByText(/Bước 1 \(đã xong\)/)).toBeInTheDocument();
    expect(steps()).toEqual([]);
  });

  it("counts only the designs still with us, and says since when", () => {
    const waiting = (n: number, submittedAt: string, status = "PENDING_REVIEW") =>
      design({ id: id(n), status, submittedAt });
    const { unmount } = renderCover([
      waiting(1, "2026-11-03T08:00:00Z"),
      waiting(2, "2026-11-03T09:30:00Z", "SALES_REVIEW"),
      design({ id: id(3), status: "DRAFT" }),
    ]);
    expect(
      screen.getByText(/^Chúng tôi đang kiểm tra 2 bản gửi ngày 03\/11\/2026\./),
    ).toBeInTheDocument();
    unmount();

    // Sent on different days: since the first of them.
    renderCover([waiting(1, "2026-11-05T08:00:00Z"), waiting(2, "2026-11-03T08:00:00Z")]);
    expect(
      screen.getByText(/^Chúng tôi đang kiểm tra 2 bản gửi từ ngày 03\/11\/2026\./),
    ).toBeInTheDocument();
  });

  it("offers one step at Báo giá: ask for the project's quote", async () => {
    const onAsk = vi.fn();
    renderCover([design({ status: "APPROVED" })], { onAsk });
    expect(current()).toMatch(/Báo giá$/);
    expect(steps()).toEqual(["Yêu cầu báo giá"]);
    await userEvent.click(screen.getByRole("button", { name: "Yêu cầu báo giá" }));
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it("does not let the ask open while the project's requests are not read", () => {
    renderCover([design({ status: "APPROVED" })], { askReady: false });
    expect(screen.getByRole("button", { name: "Yêu cầu báo giá" })).toBeDisabled();
  });

  it("offers no ask to an account that may not ask quotes", () => {
    renderCover([design({ status: "APPROVED" })], { mayAsk: false });
    expect(steps()).toEqual([]);
  });

  it("says the request is with us, and asks more only for approved designs it does not hold", () => {
    const asked = design({ id: id(1), status: "APPROVED" });
    const open = request({ approvedCount: 1, lineCount: 1, lines: [lineOf(asked)] });
    const { unmount } = renderCover([asked], { requests: [open] });
    expect(screen.getByRole("heading", { name: "Đang chờ báo giá" })).toBeInTheDocument();
    expect(
      screen.getByText("Chúng tôi đang xử lý yêu cầu gửi ngày 26/11/2026."),
    ).toBeInTheDocument();
    // The request tells its own steps on its slip: the project's three are not repeated above it.
    expect(screen.queryByRole("list", { name: "Các bước của dự án" })).toBeNull();
    expect(steps()).toEqual([]);
    unmount();

    renderCover([asked, design({ id: id(2), status: "APPROVED" })], { requests: [open] });
    expect(steps()).toEqual(["Xin báo giá 1 bản còn lại"]);
  });

  it("asks for the design that holds up an open request, and still asks more", () => {
    const back = design(returnedDto({ id: id(1), name: "Ly lạnh" }));
    renderCover([back, design({ id: id(2), status: "APPROVED" })], {
      requests: [request({ lineCount: 1, lines: [{ ...lineOf(back), designStatus: "DRAFT" }] })],
    });
    expect(screen.getByRole("heading", { name: "Cần sửa 1 bản" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sửa bản thiết kế" })).toHaveAttribute(
      "href",
      `/design/${id(1)}`,
    );
    expect(steps()).toEqual(["Xin báo giá 1 bản còn lại", "Sửa bản thiết kế"]);
    expect(screen.queryByRole("list", { name: "Các bước của dự án" })).toBeNull();
  });

  it("leads to the quote once we answered with one", () => {
    const quoteId = "5a1e0000-0000-4000-8000-000000000001";
    const quoted = design({ status: "APPROVED" });
    renderCover([quoted], {
      requests: [
        request({
          status: "CLOSED",
          closedOutcome: "QUOTED",
          quoteId,
          quoteNumber: "QT-20261126-0001",
          lineCount: 1,
          lines: [lineOf(quoted)],
        }),
      ],
    });
    expect(screen.getByRole("heading", { name: "Đã có báo giá" })).toBeInTheDocument();
    expect(screen.getByText("Báo giá QT-20261126-0001 gồm 1 bản.")).toBeInTheDocument();
    expect(steps()).toEqual(["Xem báo giá"]);
    expect(screen.getByRole("link", { name: "Xem báo giá" })).toHaveAttribute(
      "href",
      `/account/quotes/${quoteId}`,
    );
  });

  it("tells the quote in the words of its own steps, with its total and its last day", () => {
    const quoted = design({ status: "APPROVED" });
    const answered = request({
      status: "CLOSED",
      closedOutcome: "QUOTED",
      quoteId: "5a1e0000-0000-4000-8000-000000000001",
      quoteNumber: "QT-20261126-0001",
      lineCount: 1,
      lines: [lineOf(quoted)],
    });
    const held = project();
    const cover = (said: QuoteSaid) => (
      <ProjectCover
        project={held}
        designs={[quoted]}
        standing={projectStanding(held, [quoted], [answered])}
        closeGate={allowed}
        next={null}
        withQuote={(_, draw) => draw(said)}
      />
    );
    const until = "07/01/2027";
    const { unmount } = renderWithProviders(
      cover({ state: "waiting", total: "102.060.000 ₫", until }),
    );
    expect(
      screen.getByRole("heading", { name: "Chờ Quý khách trả lời báo giá" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Báo giá QT-20261126-0001 gồm 1 bản, 102.060.000 ₫, hiệu lực đến 07/01/2027.",
      ),
    ).toBeInTheDocument();
    unmount();
    const old = renderWithProviders(cover({ state: "expired", total: null, until }));
    expect(screen.getByRole("heading", { name: "Báo giá đã hết hiệu lực" })).toBeInTheDocument();
    // Answered: its last day says nothing any more.
    old.unmount();
    renderWithProviders(cover({ state: null, total: "102.060.000 ₫", until }));
    expect(screen.getByRole("heading", { name: "Đã có báo giá" })).toBeInTheDocument();
    expect(screen.queryByText(/hiệu lực đến/)).not.toBeInTheDocument();
  });

  it("says a closed project takes no more, and closes nothing twice", () => {
    renderCover([design({ status: "APPROVED" })], {
      mayAsk: false,
      over: { status: "ARCHIVED", archivedAt: "2026-12-01T08:00:00Z" },
    });
    expect(screen.getByRole("heading", { name: "Đã đóng" })).toBeInTheDocument();
    expect(steps()).toEqual([]);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
