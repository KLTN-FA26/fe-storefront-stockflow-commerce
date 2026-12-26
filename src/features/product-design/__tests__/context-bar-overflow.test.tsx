import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { SurfaceSwitcher } from "../components/studio/surface-switcher";
import { bagM, imageEl, textEl } from "../engine/__tests__/fixtures";
import { renderBar } from "./context-bar-harness";

vi.setConfig({ testTimeout: 15_000 });

// jsdom lays nothing out: widths come from these stubs, in px. A row is its fixed part plus each
// inline group and one 8 px gap per group (the bar's own gap); the end slot is `layout.end` wide,
// and `FACES` while the faces of the product stand in it as a row.
const FIXED = 500;
const GROUP = 100;
const FACES = 560;
const layout = { available: 2000, end: 0 };
const observers: ResizeObserverCallback[] = [];

beforeEach(() => {
  signIn();
  Element.prototype.scrollIntoView = vi.fn();
  observers.length = 0;
  layout.end = 0;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        observers.push(callback);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return "barSection" in this.dataset ? layout.available : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    if ("barGroup" in this.dataset) return GROUP;
    if ("barEnd" in this.dataset) {
      return this.querySelector('[role="radiogroup"]') ? FACES : layout.end;
    }
    if ("barRow" in this.dataset) {
      return FIXED + this.querySelectorAll("[data-bar-group]").length * (GROUP + 8);
    }
    return 0;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

const resize = (available: number) => {
  layout.available = available;
  act(() => {
    for (const callback of observers) callback([], {} as ResizeObserver);
  });
};
const bar = () => screen.getByRole("region", { name: "Thuộc tính phần tử" });
const inline = (role: "button" | "radio" | "switch", name: string) =>
  within(bar()).queryByRole(role, { name });

describe("a bar too narrow for its groups", () => {
  it("keeps everything inline when there is room", () => {
    layout.available = 2000;
    renderBar([textEl("t")], { template: bagM });
    expect(inline("button", "Sao chép sang mặt khác")).toBeInTheDocument();
    expect(inline("button", "Lên lớp")).toBeInTheDocument();
    expect(inline("radio", "Căn trái")).toBeInTheDocument();
  });

  it("moves the lowest-priority groups into Thêm first, and brings them back when it widens", async () => {
    const user = userEvent.setup();
    layout.available = 1108; // 500 + 6 groups x 108 = 1148: one group too many
    renderBar([textEl("t")], { template: bagM });
    expect(inline("button", "Sao chép sang mặt khác")).not.toBeInTheDocument();
    expect(inline("button", "Lên lớp")).toBeInTheDocument();
    expect(inline("button", "Độ mờ")).toBeInTheDocument();

    resize(700); // layers, align and opacity go as well
    for (const name of ["Lên lớp", "Xuống lớp"]) {
      expect(inline("button", name), name).not.toBeInTheDocument();
    }
    expect(inline("radio", "Căn trái")).not.toBeInTheDocument();
    expect(inline("button", "Độ mờ")).not.toBeInTheDocument();
    for (const name of ["Vị trí", "Xóa", "Nhân bản", "Thêm", "Màu chữ, #000000"]) {
      expect(inline("button", name), name).toBeInTheDocument();
    }

    await user.click(screen.getByRole("button", { name: "Thêm" }));
    const more = await screen.findByRole("dialog");
    expect(within(more).getByRole("button", { name: "Lên lớp" })).toBeInTheDocument();
    expect(within(more).getByRole("button", { name: "Xuống lớp" })).toBeInTheDocument();
    expect(within(more).getByRole("radio", { name: "Căn trái" })).toBeInTheDocument();
    expect(within(more).getByRole("slider", { name: "Độ mờ đục" })).toBeInTheDocument();
    expect(
      within(more).getByRole("button", { name: "Sao chép sang mặt khác" }),
    ).toBeInTheDocument();
    // What Thêm always holds for a text.
    expect(within(more).getByRole("switch", { name: "Viền chữ" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    resize(2000);
    expect(inline("button", "Sao chép sang mặt khác")).toBeInTheDocument();
    expect(inline("button", "Lên lớp")).toBeInTheDocument();
    expect(inline("radio", "Căn trái")).toBeInTheDocument();
    expect(inline("button", "Độ mờ")).toBeInTheDocument();
  });

  it("moves the wrap switch and bold/italic last of the optional groups", () => {
    layout.available = 600; // only the fixed part and Thêm fit
    renderBar([textEl("t")]);
    expect(inline("switch", "Uốn theo thân ly")).not.toBeInTheDocument();
    expect(inline("button", "In đậm")).not.toBeInTheDocument();
    expect(inline("button", "Thêm")).toBeInTheDocument();
  });

  it("keeps bold and italic inline when only the groups before them must go", () => {
    layout.available = 900; // 500 + 3 groups x 108 = 824: bold/italic, wrap and opacity stay, alignment and layers go
    renderBar([textEl("t")]);
    expect(inline("button", "In đậm")).toBeInTheDocument();
    expect(inline("button", "Lên lớp")).not.toBeInTheDocument();
  });

  it("moves the image's flips, but never its resolution badge", () => {
    layout.available = 400;
    renderBar([imageEl("i")], { template: bagM });
    expect(inline("button", "Lật ngang")).not.toBeInTheDocument();
    expect(within(bar()).getByText(/DPI/)).toBeInTheDocument();
    expect(inline("button", "Xóa")).toBeInTheDocument();
  });

  it("moves a full text's note into Thêm before any other group", async () => {
    const user = userEvent.setup();
    layout.available = 1208; // 500 + 7 groups x 108 = 1256: the note alone has to go
    renderBar([textEl("t", { content: "a".repeat(500) })], { template: bagM });
    expect(within(bar()).queryByText(/Chữ đã đạt tối đa/)).not.toBeInTheDocument();
    expect(inline("button", "Sao chép sang mặt khác")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Thêm" }));
    const more = await screen.findByRole("dialog");
    expect(within(more).getByText(/phần gõ thêm sẽ không được nhận/)).toBeInTheDocument();
  });

  it("moves an upload error of Thay ảnh into Thêm first, and says it in the live region", async () => {
    const user = userEvent.setup({ applyAccept: false });
    layout.available = 560; // the fixed part and one group at most
    const h = renderBar([imageEl("i")], { template: bagM });

    await user.upload(
      screen.getByLabelText("Chọn ảnh thay thế"),
      new File([new Uint8Array([1])], "anh.gif", { type: "image/gif" }),
    );

    const refused = /^Định dạng không được hỗ trợ/;
    await waitFor(() =>
      expect(h.announce).toHaveBeenCalledWith(expect.stringMatching(refused), { urgent: true }),
    );
    resize(560); // the row grew by the error: its observer fires
    expect(within(bar()).queryByText(refused)).not.toBeInTheDocument();
    for (const name of ["Vị trí", "Nhân bản", "Xóa", "Thay ảnh", "Thêm"]) {
      expect(inline("button", name), name).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: "Thêm" }));
    expect(within(await screen.findByRole("dialog")).getByText(refused)).toBeInTheDocument();
  });

  it("leaves the end slot its width: the groups fit what remains beside it", () => {
    layout.available = 1208;
    layout.end = 92; // 1208 - (92 + 8) = 1108, short of the 1148 the row needs: one group goes
    renderBar([textEl("t")], { template: bagM, end: <span>Mặt in</span> });
    expect(inline("button", "Sao chép sang mặt khác")).not.toBeInTheDocument();
    expect(inline("button", "Lên lớp")).toBeInTheDocument();

    layout.end = 0; // the same bar with nothing at its end has the room
    resize(1208);
    expect(inline("button", "Sao chép sang mặt khác")).toBeInTheDocument();
  });

  describe("with the faces of a bag at its end", () => {
    // 500 + 6 groups x 108 = 1148 for a text; 1716 with the row of faces and its gap.
    const row = () => screen.queryByRole("radiogroup", { name: "Mặt in" });
    const text = (available: number) => {
      layout.available = available;
      layout.end = 120;
      return renderBar([textEl("t")], { template: bagM, end: <SurfaceSwitcher /> });
    };

    it("keeps them in a row while everything fits", () => {
      text(1716);
      expect(row()).toBeInTheDocument();
      expect(inline("button", "Sao chép sang mặt khác")).toBeInTheDocument();
    });

    it("turns them into a list before any control has to go", () => {
      text(1715);
      expect(row()).not.toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Mặt in" })).toHaveTextContent("Mặt trước");
      expect(inline("button", "Sao chép sang mặt khác")).toBeInTheDocument();
      resize(1275); // the list and its gap leave 1147: one short of what the row of controls takes
      expect(inline("button", "Sao chép sang mặt khác")).not.toBeInTheDocument();
      expect(inline("button", "Lên lớp")).toBeInTheDocument();
    });

    it("gives the row back when there is room again, or nothing is selected", () => {
      const h = text(1400);
      expect(row()).not.toBeInTheDocument();
      act(() => h.editor.select(null));
      expect(row()).toBeInTheDocument();
      act(() => h.editor.select("t"));
      expect(row()).not.toBeInTheDocument();
      resize(1720); // it fits, but only just: a rounded width must not make it come and go
      expect(row()).not.toBeInTheDocument();
      resize(1740);
      expect(row()).toBeInTheDocument();
    });
  });

  it("gives the room of a group that does not fit to a smaller one behind it", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      const widthOf = (group: HTMLElement) => (group.dataset.barGroup === "wrap" ? 400 : GROUP);
      if ("barGroup" in this.dataset) return widthOf(this);
      if (!("barRow" in this.dataset)) return 0;
      const inside = [...this.querySelectorAll<HTMLElement>("[data-bar-group]")];
      return FIXED + inside.reduce((sum, group) => sum + widthOf(group) + 8, 0);
    });
    layout.available = 860; // 360 beside the fixed part: bold/italic and two more, but not the wrap switch
    renderBar([textEl("t")]);
    expect(inline("switch", "Uốn theo thân ly")).not.toBeInTheDocument();
    expect(inline("button", "In đậm")).toBeInTheDocument();
    expect(inline("button", "Độ mờ")).toBeInTheDocument();
    expect(inline("button", "Lên lớp")).not.toBeInTheDocument();
  });

  it("keeps the switch of a picture in one ink the longest, and the rules only between groups", () => {
    layout.available = 620; // the fixed part and one group
    renderBar([imageEl("i")], { template: bagM });
    expect(inline("switch", "1 màu")).toBeInTheDocument();
    expect(inline("button", "Lật ngang")).not.toBeInTheDocument();
    const group = inline("switch", "1 màu")!.closest("[data-bar-group]")!;
    expect(group.nextElementSibling?.matches("span[aria-hidden]")).toBe(false);
  });

  it("shows the end slot at any width", () => {
    layout.available = 300;
    renderBar([textEl("t")], { end: <span>Mặt in</span> });
    expect(within(bar()).getByText("Mặt in")).toBeInTheDocument();
  });

  it("follows a resize that happens after an element is selected on a bar mounted empty", () => {
    layout.available = 2000;
    const h = renderBar([textEl("t")], { selected: null, template: bagM });
    act(() => h.editor.select("t"));
    expect(inline("button", "Lên lớp")).toBeInTheDocument();
    resize(700);
    expect(inline("button", "Lên lớp")).not.toBeInTheDocument();
    expect(inline("radio", "Căn trái")).not.toBeInTheDocument();
    expect(inline("button", "Thêm")).toBeInTheDocument();
  });

  it("does not flip a group at the boundary width, tick after tick", () => {
    layout.available = 1108; // 1148 needed: the copy group (108) is hidden, 1040 remain
    renderBar([textEl("t")], { template: bagM });
    expect(inline("button", "Sao chép sang mặt khác")).not.toBeInTheDocument();
    // 1040 + 108 = 1148 fits exactly at 1148 and 1149, but not with the slack that keeps it stable.
    for (const width of [1148, 1149, 1148, 1149]) {
      resize(width);
      expect(inline("button", "Sao chép sang mặt khác"), String(width)).not.toBeInTheDocument();
    }
    for (const width of [1168, 1167, 1168, 1167]) {
      resize(width);
      expect(inline("button", "Sao chép sang mặt khác"), String(width)).toBeInTheDocument();
    }
  });

  it("re-plans when the selection changes while groups are hidden", async () => {
    const user = userEvent.setup();
    layout.available = 560; // the fixed part and one group at most
    const h = renderBar([textEl("a"), imageEl("b")], { template: bagM, selected: "a" });
    expect(inline("radio", "Căn trái")).not.toBeInTheDocument();
    act(() => h.editor.select("b"));
    expect(inline("button", "Lật ngang")).not.toBeInTheDocument();
    expect(within(bar()).getByText(/DPI/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thêm" }));
    const more = await screen.findByRole("dialog");
    expect(within(more).getByRole("button", { name: "Lật ngang" })).toBeInTheDocument();
    expect(within(more).queryByRole("radio", { name: "Căn trái" })).not.toBeInTheDocument();
  });

  it("leaves only the fixed controls and Thêm when nothing more can move, without failing", async () => {
    const user = userEvent.setup();
    layout.available = 100; // less than the fixed part: every group is in Thêm
    renderBar([imageEl("i")]);
    for (const name of ["Vị trí", "Nhân bản", "Xóa", "Vừa vùng in", "Thêm"]) {
      expect(inline("button", name), name).toBeInTheDocument();
    }
    for (const name of ["Lật ngang", "Độ mờ", "Lên lớp"]) {
      expect(inline("button", name), name).not.toBeInTheDocument();
    }
    expect(inline("switch", "Uốn theo thân ly")).not.toBeInTheDocument();
    resize(90);
    await user.click(screen.getByRole("button", { name: "Thêm" }));
    const more = await screen.findByRole("dialog");
    expect(within(more).getByRole("switch", { name: "Uốn theo thân ly" })).toBeInTheDocument();
    expect(within(more).getByRole("button", { name: "Lên lớp" })).toBeInTheDocument();
  });
});
