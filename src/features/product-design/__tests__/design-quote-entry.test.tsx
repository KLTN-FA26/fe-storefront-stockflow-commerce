import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PERM } from "@/lib/auth/permission-codes";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { MOCK_DESIGN_IDS, MOCK_PROJECT_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { getDesign, getProject } from "../api";
import { DesignQuoteEntryButton } from "../components/design-quote-entry-button";
import { StatusBanner } from "../components/studio/status-banner";
import { designBackend, type DesignBackend } from "./design-backend";

// "Xin báo giá" on an approved design in no project (UX round 3, K3): only a project asks a quote,
// so the customer picks an open project or names a new one, the design joins it, and the project's
// page opens on its quote request, with that design in it (`?ask=quote&design=…`).

const env = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: env.push }),
  usePathname: () => "/design",
  useParams: () => ({}),
}));

const { approved, draft } = MOCK_DESIGN_IDS;
const READ = { timeout: 3000 } as const;
vi.setConfig({ testTimeout: 15_000 });

let backend: DesignBackend;
beforeEach(async () => {
  env.push.mockReset();
  signIn();
  // The app's mock world: the demo's project is there (K16).
  backend = await designBackend({ seedProjects: true });
  registerMockRoute("GET", "/identity/me/permissions", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: { roles: ["CUSTOMER"], permissions: Object.values(PERM), dataScope: "OWN" },
    },
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

async function openEntry(user: ReturnType<typeof userEvent.setup>) {
  const design = await getDesign(approved);
  renderWithProviders(<DesignQuoteEntryButton design={design} />);
  const button = await screen.findByRole("button", { name: `Xin báo giá: ${design.name}` }, READ);
  expect(button).toHaveAttribute("data-variant", "default");
  await user.click(button);
  return { design, dialog: await screen.findByRole("dialog") };
}

describe("Xin báo giá", () => {
  it("puts the design in the open project chosen and opens that project's quote request", async () => {
    const user = userEvent.setup();
    const { dialog } = await openEntry(user);

    await user.click(
      await within(dialog).findByRole("button", { name: "Chọn dự án Bộ ly quán Nhà Mình" }, READ),
    );

    await vi.waitFor(() =>
      expect(env.push).toHaveBeenCalledWith(
        `/design/projects/${MOCK_PROJECT_IDS.cups}?ask=quote&design=${approved}`,
      ),
    );
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${MOCK_PROJECT_IDS.cups}/designs`, {
      designId: approved,
    });
    const project = await getProject(MOCK_PROJECT_IDS.cups);
    expect(project.designs.map((d) => d.id)).toContain(approved);
  });

  it("makes a new project from the name typed, puts the design in it and opens its quote request", async () => {
    const user = userEvent.setup();
    const { dialog } = await openEntry(user);

    await user.click(within(dialog).getByRole("button", { name: "Tạo dự án và tiếp tục" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Hãy đặt tên cho dự án");
    expect(env.push).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText("Tên dự án"), "Bộ ly Tết");
    await user.click(within(dialog).getByRole("button", { name: "Tạo dự án và tiếp tục" }));

    await vi.waitFor(() => expect(env.push).toHaveBeenCalledTimes(1));
    const target = String(env.push.mock.calls[0]?.[0]);
    expect(target).toMatch(new RegExp(`^/design/projects/[^/?]+\\?ask=quote&design=${approved}$`));
    const projectId = target.split("/")[3]?.split("?")[0] ?? "";
    const project = await getProject(projectId);
    expect(project.name).toBe("Bộ ly Tết");
    expect(project.designs.map((d) => d.id)).toEqual([approved]);
  });

  it("is offered where such a design is opened, in place of joining a request it has none of", async () => {
    const design = await getDesign(approved);
    renderWithProviders(<StatusBanner design={design} />);
    await screen.findByRole("button", { name: `Xin báo giá: ${design.name}` }, READ);
    expect(screen.queryByRole("button", { name: /yêu cầu báo giá của dự án/ })).toBeNull();
  });

  it("is not offered on a draft, nor on a design already in a project", async () => {
    const loose = await getDesign(draft);
    const own = await getProject(MOCK_PROJECT_IDS.cups);
    const inProject = own.designs.find((design) => design.status === "APPROVED")!;
    expect(inProject.project).not.toBeNull();
    const { container } = renderWithProviders(
      <>
        <DesignQuoteEntryButton design={loose} />
        <DesignQuoteEntryButton design={inProject} />
      </>,
    );
    await vi.waitFor(() =>
      expect(backend.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(container).toBeEmptyDOMElement();
  });
});
