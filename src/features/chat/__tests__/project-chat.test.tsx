import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { listMyConversations } from "../api";
import { ProjectDossier } from "../components/project-dossier";
import { projectConversations } from "../project-conversations";
import { getProjectDossier } from "../project-dossier-api";
import { chatConversationDtoSchema } from "../schemas";
import { conversationTitle } from "../selectors";

import { conversationJson, CONVERSATION_ID, QUOTE_ID } from "./fixtures";

const project = { id: CONVERSATION_ID, name: "Bộ ly mùa hè", status: "ACTIVE" };
const dossier = {
  project,
  requests: [],
  quotes: [
    {
      quote: {
        id: QUOTE_ID,
        number: "QT-1-BS1",
        kind: "SUPPLEMENT",
        baseNumber: "QT-1",
        status: "SENT",
        revision: 1,
        revising: false,
      },
      card: null,
    },
  ],
  orders: [],
};
afterEach(() => vi.restoreAllMocks());

describe("project conversations and dossier", () => {
  it("keeps general first and one conversation per project", () => {
    const rows = [
      conversationJson({ project }),
      conversationJson({ id: "general", general: true }),
      conversationJson({ id: "old", project, status: "CLOSED" }),
    ].map((row) => chatConversationDtoSchema.parse(row));
    expect(projectConversations(rows).map(conversationTitle)).toEqual([
      "Trao đổi chung",
      project.name,
    ]);
    const resolved = chatConversationDtoSchema.parse(
      conversationJson({ id: "resolved", project, status: "RESOLVED" }),
    );
    const active = chatConversationDtoSchema.parse(
      conversationJson({ id: "active", project, status: "ACTIVE" }),
    );
    expect(projectConversations([resolved, active])[0]?.id).toBe("active");
  });

  it("never picks a merged conversation as a scope's current one (C1/D129)", () => {
    const merged = chatConversationDtoSchema.parse(
      conversationJson({ id: "merged", project, status: "ACTIVE", mergedIntoId: "active" }),
    );
    const closed = chatConversationDtoSchema.parse(
      conversationJson({ id: "closed", project, status: "CLOSED" }),
    );
    expect(projectConversations([merged, closed]).map((row) => row.id)).toEqual(["closed"]);
    expect(projectConversations([merged])).toEqual([]);
  });

  it("sends projectId to the list boundary and retains latestStatus", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: {
        items: [
          conversationJson({
            project,
            latestStatus: {
              cardKind: "FUTURE",
              status: "NEW_VALUE",
              messageId: QUOTE_ID,
              seq: 3,
              sentAt: "2026-12-03T03:00:00Z",
            },
          }),
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    });
    const result = await listMyConversations({ page: 1, size: 20, projectId: project.id });
    expect(get).toHaveBeenCalledWith(
      "/chat/me/conversations",
      expect.objectContaining({ params: { page: 0, size: 20, projectId: project.id } }),
    );
    expect(result.items[0]?.latestStatus?.status).toBe("NEW_VALUE");
  });

  it("rejects malformed dossier data at the API boundary", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { project } });
    await expect(getProjectDossier(project.id)).rejects.toThrow();
  });

  it("loads the dossier when opened and renders the supplement's base number", async () => {
    const get = vi.spyOn(api, "get").mockImplementation(async (url) => ({
      data:
        url === "/identity/me/permissions"
          ? { roles: ["CUSTOMER"], permissions: ["chat-conversations:READ"], dataScope: "OWN" }
          : dossier,
    }));
    renderWithProviders(<ProjectDossier projectId={project.id} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Hồ sơ dự án" }));
    expect(await screen.findByText("Bổ sung của QT-1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "QT-1-BS1" })).toHaveAttribute(
      "href",
      `/account/quotes/${QUOTE_ID}`,
    );
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        `/chat/me/projects/${project.id}/dossier`,
        expect.anything(),
      ),
    );
  });

  it("says 'Đã áp dụng vào đơn' for an accepted supplement and 'Đã tạo đơn' for its base quote", async () => {
    const converted = (id: string, number: string, kind: string) => ({
      quote: {
        id,
        number,
        kind,
        baseNumber: kind === "SUPPLEMENT" ? "QT-1" : null,
        status: "CONVERTED",
        revision: 1,
        revising: false,
      },
      card: null,
    });
    vi.spyOn(api, "get").mockImplementation(async (url) => ({
      data:
        url === "/identity/me/permissions"
          ? { roles: ["CUSTOMER"], permissions: ["chat-conversations:READ"], dataScope: "OWN" }
          : {
              ...dossier,
              quotes: [
                converted(QUOTE_ID, "QT-1-BS1", "SUPPLEMENT"),
                converted("5a1e0000-0000-4000-8000-0000000000c1", "QT-1", "STANDARD"),
              ],
            },
    }));
    renderWithProviders(<ProjectDossier projectId={project.id} />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Hồ sơ dự án" }));

    const card = (await screen.findByRole("link", { name: "QT-1-BS1" })).closest("article")!;
    expect(within(card).getByText("Đã áp dụng vào đơn")).toBeInTheDocument();
    const base = screen.getByRole("link", { name: "QT-1" }).closest("article")!;
    expect(within(base).getByText("Đã tạo đơn")).toBeInTheDocument();
  });

  it("links a QUOTED request to its quote, and says a quote Sales took back to change", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url) => ({
      data:
        url === "/identity/me/permissions"
          ? { roles: ["CUSTOMER"], permissions: ["chat-conversations:READ"], dataScope: "OWN" }
          : {
              ...dossier,
              requests: [
                {
                  id: "5a1e0000-0000-4000-8000-0000000000d1",
                  status: "CLOSED",
                  outcome: "QUOTED",
                  lineCount: 2,
                  approvedCount: 2,
                  card: null,
                  quoteId: QUOTE_ID,
                  quoteNumber: "QT-7",
                },
              ],
              quotes: [
                {
                  quote: {
                    id: "5a1e0000-0000-4000-8000-0000000000c2",
                    number: "QT-8",
                    kind: "STANDARD",
                    status: "CHANGES_REQUESTED",
                    revision: 2,
                    revising: true,
                    revisionCause: "SALES_WITHDRAWN",
                    revisionNote: "Sửa đơn giá",
                  },
                  card: null,
                },
              ],
            },
    }));
    renderWithProviders(<ProjectDossier projectId={project.id} />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Hồ sơ dự án" }));

    expect(await screen.findByText("Đã lập báo giá")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem báo giá QT-7" })).toHaveAttribute(
      "href",
      `/account/quotes/${QUOTE_ID}`,
    );
    const withdrawn = screen.getByRole("link", { name: "QT-8" }).closest("article")!;
    expect(within(withdrawn).getByText("Sale đã thu hồi để sửa")).toBeInTheDocument();
    expect(within(withdrawn).getByText("Lý do: Sửa đơn giá")).toBeInTheDocument();
  });

  it("does not offer a dossier without read permission", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: ["CUSTOMER"], permissions: [], dataScope: "OWN" },
    });
    renderWithProviders(<ProjectDossier projectId={project.id} />);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Hồ sơ dự án" })).not.toBeInTheDocument(),
    );
  });
});
