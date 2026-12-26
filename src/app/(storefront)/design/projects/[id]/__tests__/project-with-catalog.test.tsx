import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addDesignToProject,
  addProjectQuoteLines,
  createProject,
} from "@/features/product-design/api";
import { designBackend } from "@/features/product-design/__tests__/design-backend";
import { bePage, beQuoteRow } from "@/features/quote/__tests__/fixtures";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ProjectWithCatalog } from "../project-with-catalog";

const env = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: env.replace }),
  usePathname: () => "/design/projects/x",
  useParams: () => ({}),
}));

const WAIT = { timeout: 5000 } as const;
const REQUEST = "9a000000-0000-4000-8000-000000000001";
let projectId: string;

beforeEach(async () => {
  signIn();
  await designBackend();
  projectId = (await createProject({ name: "Bộ ly quán Hoa" })).id;
  await addDesignToProject(projectId, MOCK_DESIGN_IDS.approved);
});
afterEach(() => {
  window.location.hash = "";
  env.replace.mockClear();
  vi.restoreAllMocks();
  signOut();
});

describe("a project's page, by an address of the time its quote requests stood on it", () => {
  it("goes on to the request's own page, among the quotes", async () => {
    window.location.hash = `quote-progress-${REQUEST}`;
    renderWithProviders(<ProjectWithCatalog projectId={projectId} />);
    await waitFor(
      () =>
        expect(env.replace).toHaveBeenCalledWith(
          `/account/quotes/requests/${projectId}/${REQUEST}`,
        ),
      WAIT,
    );
  });

  it("stays on the project for any other", async () => {
    window.location.hash = "quote-progress-";
    renderWithProviders(<ProjectWithCatalog projectId={projectId} />);
    expect(
      await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT),
    ).toBeInTheDocument();
    expect(env.replace).not.toHaveBeenCalled();
  });
});

describe("the quotes of a project's designs, on its page", () => {
  const ok = (data: unknown) => ({ status: 200, headers: {}, data: { success: true, data } });
  const { id: quoteId, quoteNumber } = beQuoteRow;

  it.each([
    ["answers a request", { closedOutcome: "QUOTED", quoteId, quoteNumber }],
    ["we drew up ourselves, after we closed the request", { closedOutcome: "CLOSED_BY_STAFF" }],
  ])("says that one waits for the customer which %s", async (_, over) => {
    const { request } = await addProjectQuoteLines(projectId, {
      lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 10 }],
    });
    const places = [{ where: "QUOTE", quoteId, number: quoteNumber, cartons: 10 }];
    const lines = request.lines.map((line) => ({ ...line, alreadyOn: places }));
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () =>
      ok([{ ...request, status: "CLOSED", lines, ...over }]),
    );
    registerMockRoute("GET", "/quotes", () => ok(bePage([beQuoteRow])));
    renderWithProviders(<ProjectWithCatalog projectId={projectId} />);
    const list = within(await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT));
    expect(
      await list.findByText(
        new RegExp(`^Báo giá ${quoteNumber} chờ Quý khách trả lời, hiệu lực đến`),
        undefined,
        WAIT,
      ),
    ).toBeInTheDocument();
    expect(list.getByRole("link", { name: /^Xem báo giá:/ })).toHaveAttribute(
      "href",
      `/account/quotes/${quoteId}`,
    );
  });
});
