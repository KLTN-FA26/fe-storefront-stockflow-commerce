import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { signIn, signOut } from "@/test/render";

import { ArtworkGallery } from "../components/studio/artwork-gallery";
import { setBackground, type Hex } from "../engine";
import { textEl } from "../engine/__tests__/fixtures";
import { artwork, fillsOf, renderArtworkPanel, SCREEN_3 } from "./artwork-harness";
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

const gallery = (kind: "BACKGROUND" | "ELEMENT" = "BACKGROUND", onPick = vi.fn()) => (
  <ArtworkGallery kind={kind} onPick={onPick} />
);
const colour = (color: Hex) => ({ kind: "color" as const, color });
/** The library answers these bodies in turn, whatever the mock has. */
const answer = (data: unknown) => backend.get.mockResolvedValue({ data } as never);

describe("the design library in the studio", () => {
  it("shows every drawing by group while no print method is chosen", async () => {
    renderArtworkPanel(gallery());
    const shapes = await screen.findByRole("region", { name: "Hình học" });
    expect(within(shapes).getByRole("button", { name: "Chấm bi" })).toBeInTheDocument();
    expect(within(shapes).getByRole("button", { name: "Bốn màu" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Cà phê và trà" })).toBeInTheDocument();
    expect(screen.queryByText(/Đã ẩn/)).not.toBeInTheDocument();
  });

  it("leaves out what the print method cannot print, and says why", async () => {
    renderArtworkPanel(gallery(), { option: SCREEN_3 });
    expect(await screen.findByText("Đã ẩn 1 mẫu vì in lụa tối đa 3 màu")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bốn màu" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hạt cà phê" })).toBeInTheDocument();
  });

  it("counts the white underbase, and names it", async () => {
    renderArtworkPanel(gallery(), { option: SCREEN_3, underbase: true });
    expect(
      await screen.findByText("Đã ẩn 2 mẫu vì in lụa tối đa 3 màu, lót trắng chiếm 1 màu"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Cà phê và trà" })).not.toBeInTheDocument();
  });

  it("paints each drawing in the colours a click gives it, following the design", async () => {
    const onPick = vi.fn();
    const { editor, code } = renderArtworkPanel(gallery("ELEMENT", onPick), {
      option: SCREEN_3,
      content: { elements: [textEl("t", { color: "#2563EB" })] },
    });
    await screen.findByRole("button", { name: "Khung hai lớp" });
    expect(fillsOf("Khung hai lớp")).toEqual(["#2563EB", "#C98D4E"]);
    await userEvent.click(screen.getByRole("button", { name: "Khung hai lớp" }));
    expect(onPick).toHaveBeenCalledWith({
      item: artwork("ELEMENT", "Khung hai lớp"),
      colors: ["#2563EB", "#C98D4E"],
    });
    // On a blue ground a blue ring would not show.
    act(() => editor.apply((doc) => setBackground(doc, code, colour("#2563EB"))));
    expect(fillsOf("Vòng tròn")).toEqual(["#1F4D3A"]);
  });

  it("opens a group of more than three with Xem tất cả", async () => {
    const item = artwork("BACKGROUND", "Chấm bi");
    const items = Array.from({ length: 5 }, (_, i) => ({ ...item, id: `i${i}`, name: `Mẫu ${i}` }));
    answer({ groups: [{ id: item.groupId, name: "Hình học" }], items });
    renderArtworkPanel(gallery());
    await screen.findByRole("button", { name: "Mẫu 2" });
    expect(screen.queryByRole("button", { name: "Mẫu 3" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xem tất cả Hình học" }));
    expect(screen.getByRole("button", { name: "Mẫu 4" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thu gọn Hình học" }));
    expect(screen.queryByRole("button", { name: "Mẫu 4" })).not.toBeInTheDocument();
  });

  it("says the library is empty only when it is", async () => {
    answer({ groups: [], items: [] });
    renderArtworkPanel(gallery(), { option: SCREEN_3 });
    expect(await screen.findByText("Chưa có mẫu.")).toBeInTheDocument();
  });

  it("gives the reason, not an empty library, when every drawing is left out", async () => {
    const item = artwork("BACKGROUND", "Bốn màu");
    answer({ groups: [{ id: item.groupId, name: "Hình học" }], items: [item] });
    renderArtworkPanel(gallery(), { option: SCREEN_3 });
    expect(await screen.findByText("Đã ẩn 1 mẫu vì in lụa tối đa 3 màu")).toBeInTheDocument();
    expect(screen.queryByText("Chưa có mẫu.")).not.toBeInTheDocument();
  });

  it("drops only the drawing whose outline it cannot read", async () => {
    const [good, bad] = [artwork("BACKGROUND", "Chấm bi"), artwork("BACKGROUND", "Kẻ sọc đôi")];
    answer({
      groups: [{ id: good.groupId, name: "Hình học" }],
      items: [{ ...bad, shapes: [{ slot: 0, rule: "nonzero", d: "M 0 0 Q 1 1 2 2" }] }, good],
    });
    renderArtworkPanel(gallery());
    expect(await screen.findByRole("button", { name: "Chấm bi" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kẻ sọc đôi" })).not.toBeInTheDocument();
  });

  it("can be read again when it did not load", async () => {
    const refused = new ApiError(403, "FORBIDDEN", "no");
    backend.get.mockRejectedValueOnce(refused);
    renderArtworkPanel(gallery());
    expect(await screen.findByText("Chưa tải được kho mẫu.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Chấm bi" })).toBeEnabled());
  });
});
