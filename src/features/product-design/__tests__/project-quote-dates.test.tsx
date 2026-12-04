import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESIRED_DATES_LABELS as D } from "@/constants/desired-delivery-dates";

import { formatDate } from "@/lib/format/date";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { pickDate } from "@/test/date-picker";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, createProject, getProject } from "../api";
import { ProjectQuoteSection } from "../components/project-quote-section";

import { designBackend, type DesignBackend } from "./design-backend";

// Kế hoạch 2 §C: "Tôi muốn giao nhiều đợt" on the project's quote request: the one date seeds batch
// 1, every row says what is wrong with it, the list is sent sorted and the request shows it.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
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

    await user.click(
      await screen.findByRole("button", { name: "Yêu cầu báo giá cả dự án" }, FIRST_READ),
    );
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
