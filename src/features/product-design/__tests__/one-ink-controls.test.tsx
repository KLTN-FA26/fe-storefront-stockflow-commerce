import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { useRecentColors } from "../components/studio/color-field";
import {
  addElement,
  designInOneInk,
  emptyDocument,
  oneInkPatch,
  removeElement,
  type DesignDocument,
  type ImageElement,
  type InkPlan,
  type OneInkSetting,
  type TextElement,
} from "../engine";
import { bagM, cup12oz, imageEl, textEl } from "../engine/__tests__/fixtures";
import { elementsOf, imageOf, renderBar } from "./context-bar-harness";

vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  signIn();
  useRecentColors.setState({ colors: [] });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const SETTING: OneInkSetting = { amount: 6, inverse: false, photo: false, color: "#000000" };
const inOneInk = (over: Partial<OneInkSetting> = {}): ImageElement => {
  const el = imageEl("i");
  return { ...el, ...oneInkPatch(el, { ...SETTING, ...over }) };
};
const PLAN: InkPlan = {
  color: "#000000",
  whiteStock: true,
  settingOf: (_, color) => ({ ...SETTING, color }),
};
/** A cup design in one ink, as the studio opens it. */
const cupInOneInk = (...elements: Parameters<typeof renderBar>[0]): DesignDocument =>
  designInOneInk(
    elements.reduce((doc, el) => addElement(doc, "BODY", el), emptyDocument(cup12oz)),
    PLAN,
  );

const oneInkSwitch = () => screen.getByRole("switch", { name: "1 màu" });

describe("1 màu on an image", () => {
  it("prints it in black, or in the one dark ink of the design", async () => {
    const user = userEvent.setup();
    const h = renderBar([imageEl("i"), textEl("t", { color: "#1E3A8A" })]);
    await user.click(oneInkSwitch());
    expect(imageOf(h).oneInk).toMatchObject({ color: "#1E3A8A", source: { assetId: "asset-1" } });
    expect(oneInkSwitch()).toBeChecked();
  });

  it("prints it in white on a dark ground, where it would not show otherwise", async () => {
    const user = userEvent.setup();
    const h = renderBar([imageEl("i")]);
    act(() =>
      h.editor.apply((doc) => ({
        ...doc,
        surfaces: {
          BODY: { ...doc.surfaces.BODY!, background: { kind: "color", color: "#1E3A8A" } },
        },
      })),
    );
    await user.click(oneInkSwitch());
    expect(imageOf(h).oneInk?.color).toBe("#FFFFFF");
  });

  it("gives the image back as it was when switched off, one undo step each", async () => {
    const user = userEvent.setup();
    const h = renderBar([imageEl("i")]);
    await user.click(oneInkSwitch());
    await user.click(oneInkSwitch());
    expect(JSON.parse(JSON.stringify(imageOf(h)))).toEqual(imageEl("i"));
    act(() => h.editor.undo());
    expect(imageOf(h).oneInk).toBeDefined();
    act(() => h.editor.undo());
    expect(imageOf(h).oneInk).toBeUndefined();
  });

  it("changes how much ink it takes with the slider, and which side of it", async () => {
    const user = userEvent.setup();
    const h = renderBar([inOneInk()]);
    const slider = screen.getByRole("slider", { name: "Độ đậm" });
    slider.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(imageOf(h).oneInk?.amount).toBe(8);
    const inverse = screen.getByRole("button", { name: "Đảo màu", pressed: false });
    await user.click(inverse);
    expect(imageOf(h).oneInk).toMatchObject({ amount: 8, inverse: true });
    expect(inverse).toHaveAttribute("aria-pressed", "true");
  });

  it("changes its ink; a photograph changes sides with white", async () => {
    const user = userEvent.setup();
    const h = renderBar([inOneInk({ photo: true })]);
    await user.click(screen.getByRole("button", { name: /^Màu mực/ }));
    await user.click(await screen.findByRole("button", { name: "Trắng #FFFFFF" }));
    expect(imageOf(h).oneInk).toMatchObject({ color: "#FFFFFF", inverse: true });
  });

  it("is not there for a product that takes no PNG", () => {
    renderBar([imageEl("i")], { template: { ...cup12oz, allowedFileFormats: ["image/jpeg"] } });
    expect(screen.queryByRole("switch", { name: "1 màu" })).not.toBeInTheDocument();
  });

  it("cannot be changed on a locked image", () => {
    renderBar([{ ...inOneInk(), locked: true }]);
    expect(oneInkSwitch()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Đảo màu" })).toBeDisabled();
  });

  it("says when its file could not be stored, and tries again when asked", async () => {
    const user = userEvent.setup();
    const h = renderBar([inOneInk()]);
    const retry = vi.spyOn(h.oneInkFiles, "retry").mockReturnValue(undefined);
    const key = "asset-1|6|dark|drawing|#000000";
    act(() => h.oneInkFiles.store.setState({ failed: new Map([[key, new Error("no net")]]) }));
    expect(screen.getByText(/^Chưa lưu được ảnh 1 màu\./)).toBeInTheDocument();
    expect(h.announce).toHaveBeenCalledWith(expect.stringMatching(/^Chưa lưu được ảnh 1 màu\./), {
      urgent: true,
    });
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalled();
  });
});

describe("Số màu in, for the whole design", () => {
  const mode = () => screen.getByRole("radiogroup", { name: "Số màu in" });
  const pick = (name: string) => within(mode()).getByRole("radio", { name });

  it("turns the whole design to one ink and back, one undo step each", async () => {
    const user = userEvent.setup();
    const elements = [imageEl("i"), textEl("t", { color: "#DC2626" }), textEl("u")];
    const h = renderBar(elements, { selected: null });
    expect(pick("Nhiều màu")).toBeChecked();
    await user.click(pick("1 màu"));
    expect(pick("1 màu")).toBeChecked();
    expect(h.editor.store.getState().document.oneInk?.color).toBe("#000000");
    expect(elementsOf(h).map((el) => (el as TextElement).color)).toEqual([
      undefined,
      "#000000",
      "#000000",
    ]);
    await user.click(pick("Nhiều màu"));
    expect(JSON.parse(JSON.stringify(elementsOf(h)))).toEqual(elements);
    act(() => h.editor.undo());
    expect(h.editor.store.getState().document.oneInk).toBeDefined();
  });

  it("keeps the pressed one pressed when it is pressed again", async () => {
    const user = userEvent.setup();
    const h = renderBar([textEl("t")], { selected: null });
    await user.click(pick("Nhiều màu"));
    expect(pick("Nhiều màu")).toBeChecked();
    expect(h.editor.store.getState().document.oneInk).toBeUndefined();
  });

  it("offers every ink but white on white paper, which would print nothing", async () => {
    const user = userEvent.setup();
    const h = renderBar([textEl("t")], { selected: null, document: cupInOneInk(textEl("t")) });
    await user.click(screen.getByRole("button", { name: /^Màu mực/ }));
    const red = await screen.findByRole("button", { name: "Đỏ #DC2626" });
    expect(screen.queryByRole("button", { name: "Trắng #FFFFFF" })).not.toBeInTheDocument();
    const code = screen.getByRole("textbox", { name: "Mã màu (#RRGGBB)" });
    await user.clear(code);
    await user.type(code, "FFFFFF");
    expect(h.editor.store.getState().document.oneInk?.color).toBe("#000000");
    await user.click(red);
    expect((elementsOf(h)[0] as TextElement).color).toBe("#DC2626");
  });

  it("offers white too on kraft, where it is an ink", async () => {
    const user = userEvent.setup();
    const h = renderBar([textEl("t")], { selected: null, template: bagM });
    await user.click(pick("1 màu"));
    await user.click(screen.getByRole("button", { name: /^Màu mực/ }));
    await user.click(await screen.findByRole("button", { name: "Trắng #FFFFFF" }));
    expect((elementsOf(h)[0] as TextElement).color).toBe("#FFFFFF");
  });

  it("cannot be changed while the design is read-only", () => {
    renderBar([textEl("t")], { selected: null, readOnly: true });
    expect(pick("1 màu")).toBeDisabled();
  });

  it("is not there for a product that takes no PNG", () => {
    const template = { ...cup12oz, allowedFileFormats: ["image/jpeg"] };
    renderBar([textEl("t")], { selected: null, template });
    expect(screen.queryByRole("radiogroup", { name: "Số màu in" })).not.toBeInTheDocument();
  });

  it("leaves an image its slider, and the ink or bare paper", async () => {
    const user = userEvent.setup();
    const h = renderBar([imageEl("i")], { document: cupInOneInk(imageEl("i")) });
    expect(screen.getByRole("slider", { name: "Độ đậm" })).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "1 màu" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Màu mực/ }));
    const inks = await screen.findByRole("group", { name: "Màu mực" });
    expect(within(inks).getAllByRole("button")).toHaveLength(2);
    await user.click(within(inks).getByRole("button", { name: "Để trống, màu giấy" }));
    expect(imageOf(h).oneInk?.color).toBe("#FFFFFF");
  });

  it("offers an image no ink on brown paper, where there is only the one", () => {
    const document = designInOneInk(addElement(emptyDocument(bagM), "FRONT", imageEl("i")), {
      ...PLAN,
      whiteStock: false,
    });
    renderBar([imageEl("i")], { template: bagM, document });
    expect(screen.getByRole("slider", { name: "Độ đậm" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Màu mực/ })).not.toBeInTheDocument();
  });

  it("tells of an image whose picture could not be stored, without its being selected", async () => {
    const user = userEvent.setup();
    const h = renderBar([textEl("t"), inOneInk()], { selected: null });
    const retry = vi.spyOn(h.oneInkFiles, "retry").mockReturnValue(undefined);
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
    const failed = new Map([
      ["asset-1|6|dark|drawing|#000000", new Error("no net")],
      ["asset-9|6|dark|drawing|#000000", new Error("of an image that is gone")],
    ]);
    act(() => h.oneInkFiles.store.setState({ failed }));
    expect(screen.getByText(/^Chưa lưu được ảnh 1 màu\./)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalled();
    act(() => h.editor.apply((doc) => removeElement(doc, h.code, "i")));
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
  });

  it("offers a text the ink or bare paper, and no other colour", async () => {
    const user = userEvent.setup();
    const h = renderBar([textEl("t")], { document: cupInOneInk(textEl("t")) });
    await user.click(screen.getByRole("button", { name: /^Màu chữ/ }));
    const colours = await screen.findByRole("group", { name: "Màu chữ" });
    expect(
      within(colours)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Màu mực #000000", "Để trống, màu giấy"]);
    await user.click(within(colours).getByRole("button", { name: "Để trống, màu giấy" }));
    expect((elementsOf(h)[0] as TextElement).color).toBe("#FFFFFF");
  });
});
