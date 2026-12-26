import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { ProjectQuoteRequestCard } from "../components/cards/quote-request-card";
import { ProjectDrawings } from "../components/project-goods";
import { projectQuoteRequestPayloadSchema } from "../request-quote-payloads";

import type { Good } from "../goods";

/** Two cups and a bag of one project, in the order its own page shows them. */
const GOODS: Good[] = [
  { src: "/ly-do.webp", said: ["LY-1", "Ly giấy trắng"], designId: "d-do" },
  { src: "/ly-kraft.webp", said: ["LY-2", "Ly giấy kraft"], designId: "d-kraft" },
  { src: "/tui.webp", said: ["TUI-1", "Túi giấy kraft nâu"], designId: "d-tui" },
];

const line = (designId: string, designName: string) => ({
  designId,
  designName,
  designStatus: "APPROVED",
  cartons: 40,
});

/** The pictures on the card of a request that asks these lines, by their file's name. */
function picturesOf(lines: ReturnType<typeof line>[], goods: readonly Good[] = GOODS) {
  const payload = projectQuoteRequestPayloadSchema.parse({
    scope: "PROJECT",
    requestId: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
    projectId: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a7d",
    projectName: "Tết 2027",
    status: "OPEN",
    lines,
  });
  const { container } = renderWithProviders(
    <ProjectDrawings value={(_, show) => show(goods)}>
      <ProjectQuoteRequestCard payload={payload} />
    </ProjectDrawings>,
  );
  return [...container.querySelectorAll("img")].map(
    (img) => /([\w-]+)\.webp/.exec(decodeURIComponent(img.getAttribute("src") ?? ""))?.[1],
  );
}

describe("the pictures on the card of a quote request", () => {
  it("shows the design asked for and none of its project's others", () => {
    expect(picturesOf([line("d-kraft", "Ly Tết kraft")])).toEqual(["ly-kraft"]);
  });

  it("shows several in the order of the lines beside them", () => {
    expect(picturesOf([line("d-tui", "Túi Tết"), line("d-do", "Ly Tết đỏ")])).toEqual([
      "tui",
      "ly-do",
    ]);
  });

  it("tells a design no longer in the project by the bare product of its name", () => {
    const [bare, ...rest] = picturesOf([line("d-xoa", "Túi giấy kraft nâu")]);
    expect(GOODS.map(({ src }) => src)).not.toContain(`/${bare}.webp`);
    expect(bare).toBeTruthy();
    expect(rest).toEqual([]);
  });

  it("shows nothing yet while the project is being read, never a cup that turns into another", () => {
    expect(picturesOf([line("d-kraft", "Ly Tết kraft")], [])).toEqual([]);
  });
});
