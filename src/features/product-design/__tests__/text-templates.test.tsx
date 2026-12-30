import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { MOCK_TEXT_TEMPLATES } from "@/lib/api/mock-fixtures/design-text-templates";
import { signIn, signOut } from "@/test/render";

import { openFrameBox } from "../components/studio/safe-fit";
import { TextEditingProvider } from "../components/studio/text-editing";
import { TextToolPanel } from "../components/studio/text-tool-panel";
import { placeTextTemplate } from "../components/studio/text-template-actions";
import {
  elementOutline,
  groupElement,
  MAX_ELEMENTS_PER_SURFACE,
  type FontRegistry,
  type TextElement,
} from "../engine";
import { cup12oz, sizer, textEl } from "../engine/__tests__/fixtures";
import type { PrintOption } from "../print-option-schema";
import { textTemplateListDtoSchema, type TextTemplate } from "../schemas-text-template";
import { renderArtworkPanel, SCREEN_3 } from "./artwork-harness";
import { designBackend, type DesignBackend } from "./design-backend";

let backend: DesignBackend;
beforeEach(async () => {
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const font = (label: string) => ({ label, family: label, bold: true, italic: false });
const ALL: FontRegistry = {
  montserrat: font("Montserrat"),
  lobster: font("Lobster"),
  pacifico: font("Pacifico"),
  bungee: font("Bungee"),
};
const { items: TEMPLATES } = textTemplateListDtoSchema.parse(MOCK_TEXT_TEMPLATES);
const named = (name: string): TextTemplate => {
  const found = TEMPLATES.find((t) => t.name === name);
  if (!found) throw new Error(`No template ${name}`);
  return found;
};

type Options = NonNullable<Parameters<typeof renderArtworkPanel>[1]>;
const open = (options: Options = {}) =>
  renderArtworkPanel(
    <TextEditingProvider value={{ editingId: null, start: () => true, stop: () => undefined }}>
      <TextToolPanel />
    </TextEditingProvider>,
    { fonts: ALL, ...options },
  );
type Panel = ReturnType<typeof open>;
const textsOf = ({ editor, code }: Panel) =>
  editor.store.getState().document.surfaces[code]!.elements as TextElement[];
const tile = (name: string) => screen.findByRole("button", { name });
const place = (panel: Panel, template: TextTemplate) =>
  placeTextTemplate(panel.services, { item: template, colors: template.colours });
const groupOf = (panel: Panel) =>
  groupElement(textsOf(panel), panel.services.surfaces.byCode[panel.code]!, sizer);

describe("the text templates in the Chữ tool (docs 12 §4.13)", () => {
  it("adds every part as a text of its own, in one group, as one undo step", async () => {
    const panel = open();
    await userEvent.click(await tile("Cảm ơn bạn"));
    const texts = textsOf(panel);
    expect(texts.map(({ content, color, name }) => [content, color, name])).toEqual([
      ["Cảm ơn", "#DC2626", "Cảm ơn bạn"],
      ["BẠN ĐÃ GHÉ QUÁN", "#1E3A8A", "Cảm ơn bạn"],
    ]);
    expect(texts[0]!.groupId).toBeTruthy();
    expect(texts[1]!.groupId).toBe(texts[0]!.groupId);
    expect(panel.editor.store.getState()).toMatchObject({
      selectedId: texts[0]!.id,
      groupSelected: true,
      tool: "select",
    });
    panel.editor.undo();
    expect(textsOf(panel)).toEqual([]);
  });

  it("a template of one part is a plain text", async () => {
    const panel = open();
    await userEvent.click(await tile("Xin chào"));
    expect(textsOf(panel).map((el) => el.groupId)).toEqual([undefined]);
    expect(panel.editor.store.getState().groupSelected).toBe(false);
  });

  it("shows the colours a click gives, taking over those of the design", async () => {
    const panel = open({
      option: SCREEN_3,
      content: { elements: [textEl("t", { color: "#2563EB" })] },
    });
    const fills = [...(await tile("Cảm ơn bạn")).querySelectorAll("text")].map((t) =>
      t.getAttribute("fill"),
    );
    expect(fills[0]).toBe("#2563EB");
    await userEvent.click(await tile("Cảm ơn bạn"));
    expect(
      textsOf(panel)
        .slice(1)
        .map((el) => el.color),
    ).toEqual(fills);
  });

  it("is lettered as the canvas and the print file letter it", async () => {
    open();
    const [first] = (await tile("Cảm ơn bạn")).querySelectorAll("g");
    expect(first!.style.textRendering).toMatch(/^geometricprecision$/i);
  });

  it("leaves out what the print method cannot print and the fonts this product does not have", async () => {
    const { pacifico: _, ...fonts } = ALL;
    open({ option: SCREEN_3, fonts });
    expect(await screen.findByText("Đã ẩn 1 mẫu vì in lụa tối đa 3 màu")).toBeInTheDocument();
    expect(
      screen.getByText("Đã ẩn 1 mẫu vì dùng phông chữ mà sản phẩm này không có"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bốn màu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xin chào" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trà sữa ba màu" })).toBeInTheDocument();
  });

  it("drops only a template it cannot read", async () => {
    const [good, bad] = [named("Xin chào"), named("Cảm ơn bạn")];
    const data = {
      groups: [{ id: good.groupId, name: "Lời chào" }],
      items: [{ ...bad, colours: ["#DC2626"] }, { ...bad, id: "x", parts: [] }, good],
    };
    backend.get.mockResolvedValue({ data } as never);
    open();
    const group = await screen.findByRole("region", { name: "Lời chào" });
    expect(within(group).getAllByRole("button")).toHaveLength(1);
  });

  it("waits for its fonts, so that it is spaced in them", async () => {
    let arrive: () => void = () => undefined;
    const loaded = new Promise<void>((resolve) => (arrive = resolve));
    const set = { load: vi.fn(() => loaded), addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(document, "fonts", { value: set, configurable: true });
    try {
      open();
      expect(await tile("Cảm ơn bạn")).toBeDisabled();
      arrive();
      await waitFor(() => expect(screen.getByRole("button", { name: "Cảm ơn bạn" })).toBeEnabled());
    } finally {
      Reflect.deleteProperty(document, "fonts");
    }
  });

  it("adds all of a template or nothing to a nearly full face", async () => {
    const elements = Array.from({ length: MAX_ELEMENTS_PER_SURFACE - 1 }, (_, i) =>
      textEl(`t${i}`),
    );
    const panel = open({ content: { elements } });
    await userEvent.click(await tile("Cảm ơn bạn"));
    expect(screen.getByRole("alert")).toHaveTextContent("đủ số phần tử tối đa");
    expect(textsOf(panel)).toHaveLength(MAX_ELEMENTS_PER_SURFACE - 1);
  });
});

describe("where a text template goes, and how large", () => {
  it("is half as wide as a bag's face, in its middle, with its own gaps", () => {
    const panel = open();
    place(panel, named("Cảm ơn bạn"));
    const surface = panel.services.surfaces.byCode[panel.code]!;
    const frame = openFrameBox(panel.services, surface);
    const box = groupOf(panel);
    expect(box.placement.u).toBeCloseTo(frame.u, 1);
    expect(box.placement.v).toBeCloseTo(frame.v, 1);
    expect(box.widthMm / frame.width).toBeCloseTo(0.5, 1);
    const [a, b] = textsOf(panel);
    const factor = a!.sizePt / 48;
    expect(b!.placement.v - a!.placement.v).toBeCloseTo(14 * factor, 1);
  });

  it("sets a left and a right aligned text back to back", () => {
    const panel = open();
    place(panel, named("Trà sữa ba màu"));
    const [a, b] = textsOf(panel);
    const factor = a!.sizePt / 36;
    const gap = b!.placement.u - sizer(b!).width / 2 - (a!.placement.u + sizer(a!).width / 2);
    expect(gap).toBeCloseTo(2 * factor, 1);
    expect(a!.outline!.widthMm).toBeCloseTo(0.6 * factor, 1);
  });

  const cup = (over: Partial<PrintOption>) =>
    open({
      template: cup12oz,
      option: { ...MOCK_PRINT_OPTIONS[0]!, frameWidthMm: 60, safeSideMm: 3, ...over },
    });

  it("stays inside a cup's print frame, bent along the body", () => {
    for (const template of TEMPLATES) {
      const panel = cup({ printLayout: "ONE_SIDE" });
      expect(place(panel, template)).toBe("ok");
      const surface = panel.services.surfaces.byCode[panel.code]!;
      const frame = openFrameBox(panel.services, surface);
      for (const el of textsOf(panel)) {
        expect(el.wrap).toBe(true);
        expect(elementOutline(el, surface, sizer(el)).every(frame.contains)).toBe(true);
      }
    }
  });

  it("is larger where the method could not print its smallest text", () => {
    const small = cup({ printLayout: "ONE_SIDE" });
    place(small, named("Cảm ơn bạn"));
    const large = cup({ printLayout: "ONE_SIDE", minTextPt: 8, minLineMm: 0.35 });
    place(large, named("Cảm ơn bạn"));
    expect(textsOf(small)[1]!.sizePt).toBeLessThan(8);
    expect(textsOf(large)[1]!.sizePt).toBeGreaterThanOrEqual(8);
  });
});
