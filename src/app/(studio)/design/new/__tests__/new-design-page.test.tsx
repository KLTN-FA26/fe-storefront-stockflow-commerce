import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import NewDesignPage from "../page";

vi.mock("@/features/product-design/components/new-design-screen", () => ({
  NewDesignScreen: ({ variant }: { variant: string }) => <p>{`launcher for ${variant}`}</p>,
}));

// The chooser reads the catalogue and opens the dialog: it has its own test.
vi.mock("../new-design-chooser", () => ({
  NewDesignChooser: ({ projectId }: { projectId?: string }) => (
    <p>{`chooser${projectId ? ` for project ${projectId}` : ""}`}</p>
  ),
}));

const open = async (searchParams: Record<string, string | string[] | undefined>) =>
  render(await NewDesignPage({ searchParams: Promise.resolve(searchParams) }));

describe("/design/new", () => {
  it("opens the launcher for the variant of the link (kltn-docs 13 chốt lại 2026-12-02)", async () => {
    await open({ variant: "cup-paper-12oz-wht" });
    expect(screen.getByText("launcher for cup-paper-12oz-wht")).toBeVisible();
  });

  it("takes the first value of a repeated parameter", async () => {
    await open({ variant: ["bag-kraft-l", "bag-kraft-m"] });
    expect(screen.getByText("launcher for bag-kraft-l")).toBeVisible();
  });

  it.each([
    ["no variant", {}],
    ["a blank variant", { variant: "  " }],
    ["only an old product link", { product: "ly-giay-2-lop-12oz", sku: "CUP-PAPER-12OZ-WHT" }],
  ])("opens the chooser instead of the launcher when the link has %s", async (_name, params) => {
    await open(params);
    expect(screen.getByText("chooser")).toBeVisible();
    expect(screen.queryByText(/launcher for/)).not.toBeInTheDocument();
  });

  it("keeps the project the link names when it opens the chooser", async () => {
    await open({ project: "p-1" });
    expect(screen.getByText("chooser for project p-1")).toBeVisible();
  });
});
