import { render, screen, within } from "@testing-library/react";
import { Tabs } from "radix-ui";
import { describe, expect, it } from "vitest";

import { DEAL_STEP_LABEL, DEAL_STEPS, type DealStepId } from "@/lib/domain/deal-steps";

import { DocketAhead, DocketPapers, DocketTabs, type DocketSheet } from "../docket";

/** One sheet in each of the five states a step can be in. */
const SHEETS: readonly DocketSheet[] = [
  { id: "quote", state: "done", fact: "QT-20260905-9001" },
  { id: "payments", state: "part", fact: "Đã trả 1/3 đợt" },
  { id: "production", state: "now", fact: "400/1.000 cái đạt" },
  { id: "shipping", state: "next", fact: "Sau khi in xong" },
  { id: "invoices", state: "off", fact: "Sau mỗi đợt giao" },
];

describe("DocketTabs", () => {
  it("names each sheet by its step, and tells its fact and its state to those who cannot see its mark", () => {
    render(
      <Tabs.Root defaultValue="production">
        <DocketTabs sheets={SHEETS} />
      </Tabs.Root>,
    );
    const papers = within(screen.getByRole("tablist", { name: "Hồ sơ của đơn" }));
    const said = papers.getAllByRole("tab").map((tab) => tab.getAttribute("aria-label"));
    expect(said).toEqual(["Báo giá", "Thanh toán", "Sản xuất", "Giao hàng", "Hóa đơn"]);

    for (const [name, description] of [
      ["Báo giá", "QT-20260905-9001, đã xong"],
      ["Thanh toán", "Đã trả 1/3 đợt, còn một phần"],
      ["Sản xuất", "400/1.000 cái đạt, đang ở bước này"],
      ["Giao hàng", "Sau khi in xong, chưa tới"],
      ["Hóa đơn", "Sau mỗi đợt giao, không thực hiện"],
    ] as const) {
      expect(papers.getByRole("tab", { name })).toHaveAccessibleDescription(description);
    }
    expect(papers.getByRole("tab", { selected: true })).toHaveAccessibleName("Sản xuất");
  });
});

describe("DocketPapers", () => {
  const papers = () => {
    render(
      <DocketPapers
        open="payments"
        sheets={SHEETS.map((sheet) =>
          sheet.state === "next" || sheet.state === "off"
            ? sheet
            : { ...sheet, href: `/account/orders/1?tab=${sheet.id}` },
        )}
      />,
    );
    return within(screen.getByRole("list", { name: "Hồ sơ của đơn" }));
  };

  it("leads to the papers that lie elsewhere, and to none that has not been written", () => {
    const list = papers();
    expect(list.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/account/orders/1?tab=quote",
      "/account/orders/1?tab=production",
    ]);
    expect(list.getAllByRole("listitem")).toHaveLength(SHEETS.length);
  });

  it("marks the paper that lies open, which is no link to itself", () => {
    const open = papers().getByRole("listitem", { current: "step" });
    expect(open).toHaveTextContent("Thanh toánĐã trả 1/3 đợt, còn một phần");
    expect(within(open).queryByRole("link")).not.toBeInTheDocument();
  });

  it("tells each paper's fact and state in its own words", () => {
    expect(papers().getByRole("link", { name: /^Sản xuất/ })).toHaveAccessibleName(
      /400\/1\.000 cái đạt.*đang ở bước này/,
    );
  });
});

describe("DocketAhead", () => {
  // The stages of an order are counted in its list: papers numbered here would count its steps a second way.
  it("names the papers in their order, and numbers none", () => {
    const says = Object.fromEntries(DEAL_STEPS.map((id) => [id, "Có sau"])) as Record<
      DealStepId,
      string
    >;
    render(<DocketAhead says={says} />);
    const papers = within(screen.getByRole("list", { name: "Hồ sơ của một đơn" }));
    expect(papers.getAllByRole("listitem").map((paper) => paper.textContent)).toEqual(
      DEAL_STEPS.map((id) => `${DEAL_STEP_LABEL[id]}Có sau`),
    );
  });
});
