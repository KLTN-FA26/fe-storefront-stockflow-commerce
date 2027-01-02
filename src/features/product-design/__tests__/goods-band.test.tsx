import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { goodsLook } from "@/components/storefront/desk/goods";
import { renderWithProviders } from "@/test/render";

import { GoodsBand } from "../components/goods-band";
import { design } from "./fixtures";
import { everythingSeen } from "./seen";

beforeEach(everythingSeen);
afterEach(() => vi.unstubAllGlobals());

const sent = (n: number, over: Record<string, unknown> = {}) =>
  design({
    id: `7c1f0a00-0000-4000-8000-0000000003${10 + n}`,
    name: `Bản ${n}`,
    status: "APPROVED",
    previewUrl: `https://example.test/preview-${n}.png`,
    ...over,
  });

const band = (props: Partial<Parameters<typeof GoodsBand>[0]> = {}) =>
  renderWithProviders(
    <GoodsBand designs={[]} count={0} sizes="10rem" className="h-56" {...props} />,
  );

const names = () => screen.queryAllByRole("img").map((image) => image.getAttribute("alt"));
const srcOf = (name: string) =>
  decodeURIComponent(screen.getByRole("img", { name }).getAttribute("src") ?? "");

describe("GoodsBand: a project's goods side by side", () => {
  it("shows a design by its preview, and one never drawn by the bare product it is on", async () => {
    const bare = sent(2, {
      status: "DRAFT",
      previewUrl: null,
      product: { slug: "cup-pet-500ml", title: "Ly nhựa PET 500ml" },
      variant: { sku: "CUP-PET-500ML", label: "Trong 500ml" },
    });
    band({ designs: [sent(1), bare], count: 2 });
    await screen.findByRole("img", { name: "Bản 2" });
    expect(srcOf("Bản 1")).toContain("preview-1.png");
    expect(srcOf("Bản 2")).toContain(goodsLook("Ly nhựa PET trong").picture);
  });

  it("puts the approved first, however the project orders them", async () => {
    band({ designs: [sent(1, { status: "DRAFT" }), sent(2)], count: 2 });
    await screen.findByRole("img", { name: "Bản 1" }); // a draft's picture waits for what the browser keeps of it
    expect(names()).toEqual(["Bản 2", "Bản 1"]);
  });

  it("past four, says on the last how many more there are", () => {
    band({ designs: [1, 2, 3, 4, 5, 6, 7].map((n) => sent(n)), count: 7 });
    expect(names()).toEqual(["Bản 1", "Bản 2", "Bản 3", "Bản 4"]);
    expect(screen.getByText("và 3 bản nữa")).toBeInTheDocument();
  });

  it("shows four designs as four, with nothing more said", () => {
    band({ designs: [1, 2, 3, 4].map((n) => sent(n)), count: 4 });
    expect(names()).toHaveLength(4);
    expect(screen.queryByText(/bản nữa/)).not.toBeInTheDocument();
  });

  it("keeps a place for each design while they are read", () => {
    const { container } = band({ designs: undefined, count: 3 });
    expect(names()).toEqual([]);
    expect(container.querySelectorAll(".animate-pulse")).toHaveLength(3);
  });

  it("invites with the bare goods, by name, where nothing is designed yet", () => {
    band({ named: true });
    for (const name of [
      "Ly giấy trắng",
      "Túi giấy kraft nâu",
      "Ly nhựa PET trong",
      "Ly giấy kraft",
    ])
      expect(screen.getByText(name)).toBeInTheDocument();
  });
});
