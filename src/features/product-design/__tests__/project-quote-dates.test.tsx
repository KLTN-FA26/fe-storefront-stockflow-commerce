import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESIRED_DATES_LABELS as D } from "@/constants/desired-delivery-dates";

import { formatDate } from "@/lib/format/date";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { pickDate } from "@/test/date-picker";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, addProjectQuoteLines, createProject, getProject } from "../api";
import { currentQuoteRequest, useProjectQuoteRequests } from "../quote-request-queries";
import { ProjectQuoteSection } from "../components/project-quote-section";
import { ProjectSteps } from "../components/project-steps";
import type { DesignProject } from "../types";

import { designBackend, type DesignBackend } from "./design-backend";

// Kế hoạch 2 §C: "Tôi muốn giao nhiều đợt" on the project's quote request: the one date seeds batch
// 1, every row says what is wrong with it, the list is sent sorted and the request shows it.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/components/shared/LocationMap", () => ({
  LocationMap: () => <div role="region" aria-label="Bản đồ" />,
}));
vi.setConfig({ testTimeout: 20_000 });

const YEAR = new Date().getFullYear() + 1;
const LATE = `${YEAR}-12-31`;
const EARLY = `${YEAR}-12-10`;
const FIRST_READ = { timeout: 3000 } as const;
const DATE_LABEL = "Ngày giao mong muốn (không bắt buộc)";

let backend: DesignBackend;
beforeEach(async () => {
  signIn();
  backend = await designBackend();
});

function ProjectQuoteView({ project }: { project: DesignProject }) {
  const [asking, setAsking] = useState(false);
  const requests = useProjectQuoteRequests(project.id);
  return (
    <>
      <ProjectSteps
        stage="quote"
        designs={project.designs}
        createGate={{ allowed: true }}
        quoteRequest={currentQuoteRequest(requests.data)}
        mayAskQuote
        onAskQuote={() => setAsking(true)}
      />
      <ProjectQuoteSection
        project={project}
        designs={project.designs}
        asking={asking}
        onAskingChange={setAsking}
      />
    </>
  );
}

it("has one request CTA across the steps and section, and resets the dialog on reopening", async () => {
  const user = userEvent.setup();
  const { id } = await createProject({ name: "Bộ ly" });
  await addDesignToProject(id, MOCK_DESIGN_IDS.approved);
  const project = await getProject(id);
  renderWithProviders(<ProjectQuoteView project={project} />);
  expect(screen.getAllByRole("button", { name: "Yêu cầu báo giá" })).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Yêu cầu báo giá" }));
  const dialog = await screen.findByRole("dialog", { name: "Yêu cầu báo giá" });
  const checkbox = await within(dialog).findByRole("checkbox", undefined, FIRST_READ);
  expect(within(dialog).getByText(project.designs[0]!.customerSku!)).toBeInTheDocument();
  await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "42");
  await user.click(checkbox);
  expect(within(dialog).getByRole("button", { name: "Gửi yêu cầu" })).toBeDisabled();
  await user.click(within(dialog).getByRole("button", { name: "Huỷ" }));
  await user.click(screen.getByRole("button", { name: "Yêu cầu báo giá" }));
  const reopened = await screen.findByRole("dialog");
  expect(await within(reopened).findByRole("checkbox", undefined, FIRST_READ)).toBeChecked();
  expect(within(reopened).getByLabelText("Số thùng mong muốn")).toHaveValue(null);
});

it("keeps one additional-request action when the project already has a quote", async () => {
  const { id } = await createProject({ name: "Bộ ly" });
  await addDesignToProject(id, MOCK_DESIGN_IDS.approved);
  const project = await getProject(id);
  const { request } = await addProjectQuoteLines(id, {
    lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 10 }],
  });
  registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: [
        {
          ...request,
          status: "CLOSED",
          closedOutcome: "QUOTED",
          quoteId: "5a1e0000-0000-4000-8000-000000000001",
          quoteNumber: "QT-001",
        },
      ],
    },
  }));
  renderWithProviders(<ProjectQuoteView project={project} />);
  await screen.findByText("Dự án đã có báo giá QT-001", undefined, FIRST_READ);
  expect(screen.getAllByRole("button", { name: "Yêu cầu thêm" })).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Yêu cầu báo giá" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Báo giá của dự án" })).toBeInTheDocument();
});

it("distinguishes identical names by each design's SKU and preview", async () => {
  const user = userEvent.setup();
  const { id } = await createProject({ name: "Bộ ly" });
  await addDesignToProject(id, MOCK_DESIGN_IDS.approved);
  const project = await getProject(id);
  const first = {
    ...project.designs[0]!,
    name: "Ly 12-oz",
    customerSku: "SKU-01",
    previewUrl: "/first.png",
  };
  const second = {
    ...first,
    id: MOCK_DESIGN_IDS.returned,
    customerSku: "SKU-02",
    previewUrl: "/second.png",
  };
  renderWithProviders(<ProjectQuoteSection project={project} designs={[first, second]} />);
  await user.click(await screen.findByRole("button", { name: "Yêu cầu báo giá" }, FIRST_READ));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByText("SKU-01", undefined, FIRST_READ);
  expect(within(dialog).getByText("SKU-02")).toBeInTheDocument();
  const rows = within(dialog).getAllByRole("listitem");
  for (const [index, sku] of ["SKU-01", "SKU-02"].entries()) {
    expect(within(rows[index]!).getByText(sku)).toBeInTheDocument();
    expect(within(rows[index]!).getByRole("img", { name: "Ly 12-oz" })).toBeInTheDocument();
  }
  expect(within(dialog).getAllByRole("img")[0]).not.toHaveAttribute(
    "src",
    within(dialog).getAllByRole("img")[1]!.getAttribute("src"),
  );
});

it("hides delivery fields on merge, restores separate validation and sends no delivery fields", async () => {
  const user = userEvent.setup();
  const { id } = await createProject({ name: "Bộ ly" });
  await addDesignToProject(id, MOCK_DESIGN_IDS.approved);
  const project = await getProject(id);
  const quoteId = "5a1e0000-0000-4000-8000-000000000001";
  registerMockRoute("GET", "/design-projects/:id/quote-options", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: {
        project: { id, name: project.name, status: "ACTIVE" },
        deliveryAddress: {},
        deals: [
          {
            kind: "SUPPLEMENT",
            baseQuoteId: quoteId,
            quoteVersion: 1,
            status: "DRAFT",
            orderNumber: "SO-001",
            mergeable: true,
          },
        ],
        designs: [
          { designId: MOCK_DESIGN_IDS.approved, name: "Ly", status: "APPROVED", alreadyOn: [] },
        ],
      },
    },
  }));
  renderWithProviders(<ProjectQuoteSection project={project} designs={project.designs} />);
  await user.click(await screen.findByRole("button", { name: "Yêu cầu báo giá" }, FIRST_READ));
  const dialog = await screen.findByRole("dialog");
  const merge = await within(dialog).findByRole("radio", { name: /SO-001/ }, FIRST_READ);
  const address = within(dialog).getByRole("combobox");
  expect(within(dialog).getByRole("region", { name: "Bản đồ" })).toBeInTheDocument();
  const destination = within(dialog).getByRole("radiogroup");
  expect(
    destination.compareDocumentPosition(address) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "40");
  await user.click(within(dialog).getByRole("switch", { name: D.multiple }));
  await user.click(merge);
  expect(within(dialog).queryByRole("combobox")).toBeNull();
  expect(within(dialog).queryByRole("region", { name: "Bản đồ" })).toBeNull();
  expect(within(dialog).queryByRole("switch", { name: D.multiple })).toBeNull();
  expect(within(dialog).queryByLabelText("Đợt 1")).toBeNull();
  await user.click(within(dialog).getByRole("radio", { name: "Báo giá riêng" }));
  expect(within(dialog).getByRole("combobox")).toBeInTheDocument();
  backend.post.mockClear();
  await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
  expect(await within(dialog).findAllByText(D.missing)).not.toHaveLength(0);
  expect(backend.post).not.toHaveBeenCalled();
  await user.click(merge);
  await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
  await waitFor(
    () =>
      expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
        lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 40 }],
        destination: { kind: "MERGE", quoteId, quoteVersion: 1 },
      }),
    FIRST_READ,
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("ProjectQuoteSection: several delivery dates", () => {
  it("asks a date per batch, checks each row, sends them sorted and shows them", async () => {
    const user = userEvent.setup();
    const { id } = await createProject({ name: "Bộ ly" });
    await addDesignToProject(id, MOCK_DESIGN_IDS.approved);
    const project = await getProject(id);
    renderWithProviders(<ProjectQuoteSection project={project} designs={project.designs} />);

    await user.click(await screen.findByRole("button", { name: "Yêu cầu báo giá" }, FIRST_READ));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findAllByRole("checkbox", undefined, FIRST_READ);
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "40");
    await pickDate(user, within(dialog).getByLabelText(DATE_LABEL), LATE);
    expect(within(dialog).getByText(D.hint)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("switch", { name: D.multiple }));
    // The one date is batch 1; batch 2 waits for its date.
    expect(within(dialog).queryByLabelText(DATE_LABEL)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Đợt 1")).toHaveTextContent(formatDate(LATE));
    expect(within(dialog).getByRole("button", { name: D.remove(1) })).toBeDisabled();

    backend.post.mockClear();
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(await within(dialog).findByText(D.missing)).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Đợt 2")).toHaveAttribute("aria-invalid", "true");
    expect(backend.post).not.toHaveBeenCalled();

    // Picked earlier than batch 1, it becomes batch 1.
    await pickDate(user, within(dialog).getByLabelText("Đợt 2"), EARLY);
    expect(within(dialog).getByLabelText("Đợt 1")).toHaveTextContent(formatDate(EARLY));
    expect(within(dialog).getByLabelText("Đợt 2")).toHaveTextContent(formatDate(LATE));

    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    await within(dialog).findByText(
      "Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.",
      undefined,
      FIRST_READ,
    );
    expect(backend.post).toHaveBeenCalledWith(
      `/design-projects/${id}/quote-request-lines`,
      expect.objectContaining({
        lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 40 }],
        desiredDeliveryDate: EARLY,
        desiredDeliveryDates: [EARLY, LATE],
      }),
    );

    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    expect(
      await screen.findByText(
        new RegExp(D.batches(2, `${formatDate(EARLY)}, ${formatDate(LATE)}`)),
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
  });
});
