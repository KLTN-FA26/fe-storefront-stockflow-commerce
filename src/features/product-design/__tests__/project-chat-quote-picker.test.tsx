import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { api } from "@/lib/api/client";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import * as permissions from "@/lib/auth/my-permissions";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, createProject, getProject } from "../api";
import { GeneralChatQuotePicker } from "../components/general-chat-quote-picker";
import { ProjectChatQuotePicker } from "../components/project-chat-quote-picker";
import { quotableProjects } from "../project-chat-selectors";

import { designBackend } from "./design-backend";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 15000 });
beforeEach(async () => {
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("project chat quote picker", () => {
  it("shows only approved designs and submits through the existing project request form", async () => {
    const project = await createProject({ name: "Bộ ly chat" });
    await addDesignToProject(project.id, MOCK_DESIGN_IDS.approved);
    await addDesignToProject(project.id, MOCK_DESIGN_IDS.returned);
    const detail = await getProject(project.id);
    const approved = detail.designs.find((d) => d.status === "APPROVED");
    expect(approved).toBeDefined();
    renderWithProviders(<ProjectChatQuotePicker projectId={project.id} />);
    const user = userEvent.setup();
    const trigger = await screen.findByRole(
      "button",
      { name: "Yêu cầu báo giá" },
      { timeout: 3000 },
    );
    await waitFor(() => expect(trigger).toBeEnabled());
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findAllByRole("checkbox", undefined, { timeout: 3000 }),
    ).toHaveLength(1);
    expect(within(dialog).getByRole("checkbox")).toBeChecked();
    await user.type(await within(dialog).findByLabelText("Số thùng mong muốn"), "40");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(
      await within(dialog).findByText(/Đã gửi yêu cầu/, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("names the project conversation it is sent from (conversationId)", async () => {
    const project = await createProject({ name: "Bộ ly hội thoại" });
    await addDesignToProject(project.id, MOCK_DESIGN_IDS.approved);
    const post = vi.spyOn(api, "post");
    const conversationId = "c0c00000-0000-4000-8000-000000000001";
    renderWithProviders(
      <ProjectChatQuotePicker projectId={project.id} conversationId={conversationId} />,
    );
    const user = userEvent.setup();
    const trigger = await screen.findByRole("button", { name: "Yêu cầu báo giá" });
    await waitFor(() => expect(trigger).toBeEnabled());
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    await user.type(await within(dialog).findByLabelText("Số thùng mong muốn"), "40");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        expect.stringContaining("/quote-request-lines"),
        expect.objectContaining({ conversationId }),
      ),
    );
  });

  it("disables requesting when the project has no approved design", async () => {
    const project = await createProject({ name: "Bộ nháp" });
    renderWithProviders(<ProjectChatQuotePicker projectId={project.id} />);
    expect(
      await screen.findByText("Dự án chưa có thiết kế đã duyệt.", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yêu cầu báo giá" })).toBeDisabled();
  });
});

describe("chosen from the general conversation", () => {
  it("opens the same form at once, with no button of its own, and says when it was sent", async () => {
    const project = await createProject({ name: "Bộ ly chung" });
    await addDesignToProject(project.id, MOCK_DESIGN_IDS.approved);
    const chosen = { onClose: vi.fn(), onSent: vi.fn() };
    renderWithProviders(<ProjectChatQuotePicker projectId={project.id} chosen={chosen} />);
    const user = userEvent.setup();
    const dialog = await screen.findByRole("dialog", undefined, { timeout: 3000 });
    expect(screen.queryByRole("button", { name: "Yêu cầu báo giá" })).not.toBeInTheDocument();
    await user.type(await within(dialog).findByLabelText("Số thùng mong muốn"), "40");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() => expect(chosen.onSent).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(chosen.onClose).not.toHaveBeenCalled();
  });

  it("tells the caller when the form is closed unsent", async () => {
    const project = await createProject({ name: "Bộ ly đóng" });
    await addDesignToProject(project.id, MOCK_DESIGN_IDS.approved);
    const chosen = { onClose: vi.fn(), onSent: vi.fn() };
    renderWithProviders(<ProjectChatQuotePicker projectId={project.id} chosen={chosen} />);
    await screen.findByRole("dialog", undefined, { timeout: 3000 });
    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(chosen.onClose).toHaveBeenCalledTimes(1));
    expect(chosen.onSent).not.toHaveBeenCalled();
  });
});

describe("from the general conversation: the project first", () => {
  it("offers every design project with an approved design, conversation or not, then its form", async () => {
    const ready = await createProject({ name: "Bộ ly sẵn sàng" });
    await addDesignToProject(ready.id, MOCK_DESIGN_IDS.approved);
    await createProject({ name: "Bộ nháp trống" });
    const onSent = vi.fn();
    renderWithProviders(<GeneralChatQuotePicker onSent={onSent} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: P.quoteRequest }));
    const choose = await screen.findByRole("dialog", { name: P.chooseProject });
    const option = await within(choose).findByRole(
      "button",
      { name: "Bộ ly sẵn sàng" },
      { timeout: 3000 },
    );
    expect(within(choose).queryByRole("button", { name: "Bộ nháp trống" })).toBeNull();
    await user.click(option);

    const dialog = await screen.findByRole(
      "dialog",
      { name: /Yêu cầu báo giá cả dự án|Thêm bản vào yêu cầu báo giá/ },
      { timeout: 3000 },
    );
    await user.type(await within(dialog).findByLabelText("Số thùng mong muốn"), "40");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() => expect(onSent).toHaveBeenCalledWith(ready.id), { timeout: 3000 });
  });

  it("keeps a summary without the approved count, drops one that says none", () => {
    const rows: Array<{ id: string; approvedCount?: number }> = [
      { id: "a", approvedCount: 0 },
      { id: "b", approvedCount: 2 },
      { id: "c" },
    ];
    expect(quotableProjects(rows).map((row) => row.id)).toEqual(["b", "c"]);
  });
});

it("hides the quick request action without quote-request permission", async () => {
  const project = await createProject({ name: "Permission fixture" });
  vi.spyOn(permissions, "useHasPermission").mockReturnValue(false);
  const { unmount } = renderWithProviders(<ProjectChatQuotePicker projectId={project.id} />);
  expect(screen.queryByRole("button", { name: P.quoteRequest })).not.toBeInTheDocument();
  unmount();
});
