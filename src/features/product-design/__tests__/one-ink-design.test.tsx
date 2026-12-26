import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { BackgroundToolPanel } from "../components/studio/background-tool-panel";
import { FailedIssues } from "../components/studio/preflight-panel";
import { ShapeToolPanel } from "../components/studio/shape-tool-panel";
import { useStudio } from "../components/studio/studio-context";
import { PANEL_BODY } from "../components/studio/studio-panel-context";
import { TextEditingProvider } from "../components/studio/text-editing";
import { TextToolPanel } from "../components/studio/text-tool-panel";
import { useOneInkDesign } from "../components/studio/use-one-ink-design";
import { addElement, type ImageElement, type ShapeElement, type TextElement } from "../engine";
import { bagM, cup12oz, imageEl, textEl } from "../engine/__tests__/fixtures";
import type { ReportedPreflightIssue } from "../types";
import { fillsOf, renderArtworkPanel, SCREEN_3 } from "./artwork-harness";
import { designBackend } from "./design-backend";

// "1 màu" for the whole design: what comes into it takes its ink, and the library shows that beforehand.

vi.setConfig({ testTimeout: 15_000 });

beforeEach(async () => {
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const INK = "#1E3A8A";
const BARE = "#FFFFFF";

/** What the studio does beside its panels (`useStudioServices`). */
function KeptInOneInk() {
  const { editor, template, images } = useStudio();
  useOneInkDesign({ editor, template, images, readOnly: false });
  return null;
}

type Options = NonNullable<Parameters<typeof renderArtworkPanel>[1]>;
const open = (panel: ReactNode, options: Options = {}) =>
  renderArtworkPanel(
    <TextEditingProvider value={{ editingId: null, start: () => true, stop: () => undefined }}>
      <KeptInOneInk />
      {panel}
    </TextEditingProvider>,
    { template: cup12oz, option: SCREEN_3, oneInk: INK, ...options },
  );
type Panel = ReturnType<typeof open>;
const surfaceOf = ({ editor, code }: Panel) => editor.store.getState().document.surfaces[code]!;
const elementsOf = (panel: Panel) => surfaceOf(panel).elements;

describe("the library in one ink", () => {
  it("draws every drawing as it will be placed, whatever number of colours it has", async () => {
    const panel = open(<ShapeToolPanel />);
    const button = await screen.findByRole("button", { name: "Khung hai lớp" });
    const colours = new Set(fillsOf("Khung hai lớp"));
    for (const hex of colours) expect([INK, BARE]).toContain(hex);
    await userEvent.click(button);
    const shape = () => elementsOf(panel)[0] as ShapeElement;
    await waitFor(() => expect(new Set(shape().colors)).toEqual(colours));
    // Its own are kept for the way back.
    expect(shape().coloured?.colors).toHaveLength(shape().colors.length);
    expect(shape().coloured?.colors).not.toEqual(shape().colors);
  });

  it("leaves nothing out for having too many colours", async () => {
    const option = { ...SCREEN_3, maxColours: 1 };
    renderArtworkPanel(<ShapeToolPanel />, { template: cup12oz, option });
    await screen.findByText(/^Đã ẩn/);
    cleanup();
    open(<ShapeToolPanel />, { option });
    await screen.findByRole("button", { name: "Khung hai lớp" });
    expect(screen.queryByText(/^Đã ẩn/)).not.toBeInTheDocument();
  });

  it("prints a chosen pattern in the ink", async () => {
    const panel = open(<BackgroundToolPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Họa tiết" }));
    await userEvent.click(await screen.findByRole("button", { name: "Chấm bi" }));
    await waitFor(() => {
      const { background } = surfaceOf(panel);
      expect(background.kind === "pattern" && background.colors).toEqual([INK]);
    });
  });
});

describe("a design in one ink", () => {
  it("takes a new text, a coloured image and the brush in its ink, with no undo step more", async () => {
    const panel = open(<TextToolPanel />);
    expect(panel.editor.store.getState().brush.color).toBe(INK);
    act(() =>
      panel.editor.apply((doc) => ({
        ...doc,
        surfaces: {
          BODY: {
            ...doc.surfaces.BODY!,
            elements: [textEl("t", { color: "#DC2626" }), imageEl("i")],
          },
        },
      })),
    );
    await waitFor(() => expect((elementsOf(panel)[0] as TextElement).color).toBe(INK));
    expect((elementsOf(panel)[1] as ImageElement).oneInk?.color).toBe(INK);
    act(() => panel.editor.undo());
    expect(elementsOf(panel)).toEqual([]);
    expect(panel.editor.store.getState().canUndo).toBe(false);
  });

  it("offers no plain ground on kraft while something lies there: it would hide it", async () => {
    open(<BackgroundToolPanel />, {
      template: bagM,
      content: { elements: [textEl("t")] },
    });
    expect(screen.getByRole("radio", { name: "Màu" })).toBeDisabled();
    expect(screen.getByText(/nền màu sẽ che hết chữ và hình/)).toBeInTheDocument();
  });

  it("puts no plain ground on the other faces of a kraft bag either where something lies", async () => {
    const { editor } = open(<BackgroundToolPanel />, {
      template: bagM,
      content: { background: { kind: "color", color: "#1E3A8A" } },
    });
    const toAll = () => screen.getByRole("button", { name: "Áp dụng cho mọi mặt" });
    expect(toAll()).toBeEnabled();
    act(() => editor.apply((doc) => addElement(doc, "BACK", textEl("t"))));
    expect(toAll()).toBeDisabled();
    expect(screen.getByText(/nền màu sẽ che hết chữ và hình/)).toBeInTheDocument();
  });
});

describe("In 1 màu in the check panel", () => {
  const inPanel = (list: ReactNode) => (
    <div data-slot={PANEL_BODY} tabIndex={-1} role="group" aria-label="Bảng">
      {list}
    </div>
  );
  const issue = (over: Partial<ReportedPreflightIssue>): ReportedPreflightIssue =>
    ({ level: "fail", message: "Lỗi", ...over }) as ReportedPreflightIssue;
  const openIssues = (issues: ReportedPreflightIssue[], options: Options = {}) =>
    renderArtworkPanel(inPanel(<FailedIssues issues={issues} onLocate={() => undefined} />), {
      template: cup12oz,
      option: SCREEN_3,
      content: { elements: [imageEl("i"), textEl("t", { color: "#DC2626" })] },
      ...options,
    });

  it("prints a photograph the method refuses in one ink, that image alone", async () => {
    const panel = openIssues([
      issue({ ruleId: "TONE_NOT_ALLOWED", surfaceCode: "BODY", elementId: "i" }),
    ]);
    await userEvent.click(screen.getByRole("button", { name: "In ảnh này 1 màu" }));
    expect((elementsOf(panel)[0] as ImageElement).oneInk).toBeDefined();
    expect((elementsOf(panel)[1] as TextElement).color).toBe("#DC2626");
  });

  it("prints a design of too many colours in one ink, and is gone then", async () => {
    const texts = [textEl("t", { color: "#DC2626" }), textEl("u", { color: "#1E3A8A" })];
    const panel = openIssues([issue({ ruleId: "COLOR_COUNT_EXCEEDED" })], {
      content: { elements: texts },
    });
    await userEvent.click(screen.getByRole("button", { name: "In cả thiết kế 1 màu" }));
    const colours = elementsOf(panel).map((el) => (el as TextElement).color);
    expect(colours).toEqual(["#000000", "#000000"]);
    expect(screen.queryByRole("button", { name: /1 màu$/ })).not.toBeInTheDocument();
    expect(panel.announce).toHaveBeenCalledWith("Đã chuyển cả thiết kế sang in 1 màu");
    // The button is gone, and the keyboard goes on where it was.
    expect(screen.getByRole("group", { name: "Bảng" })).toHaveFocus();
  });

  it("is not there for a locked image, a read-only design or a product without PNG", () => {
    const refused = [issue({ ruleId: "TONE_NOT_ALLOWED", surfaceCode: "BODY", elementId: "i" })];
    openIssues(refused, { content: { elements: [imageEl("i", { locked: true })] } });
    openIssues(refused, { readOnly: true });
    openIssues(refused, { template: { ...cup12oz, allowedFileFormats: ["image/jpeg"] } });
    expect(screen.queryByRole("button", { name: /1 màu$/ })).not.toBeInTheDocument();
  });
});
