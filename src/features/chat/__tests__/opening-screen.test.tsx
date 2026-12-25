import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatNewScreen } from "../components/chat-new-screen";
import { ProjectDrawings } from "../components/project-goods";

import { deliveryLeadOf } from "../components/use-chat-entry";

import { conversationJson } from "./fixtures";

// The first message: what one may write about, by its picture, and a sentence to begin with.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/chat/new",
}));

const PROJECTS = [
  { id: "p-1", name: "Bộ ly quán Nhà Mình" },
  { id: "p-2", name: "Ly giấy Tết 2027" },
];
const ORDER_ID = "0a000000-0000-4000-8000-000000000001";
let permissions: string[];
let talks: unknown[];

beforeEach(() => {
  permissions = ["chat-conversations:READ", "chat-conversations:CREATE"];
  talks = [];
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions")
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    if (url === `/orders/me/${ORDER_ID}`)
      return { data: { lines: [{ designName: "Ly trà trái cây", previewUrl: "/ly-tra.webp" }] } };
    const page = { page: 0, size: 20, totalElements: talks.length, totalPages: 1 };
    return { data: { ...page, items: talks, hasNext: false, hasPrevious: false } };
  });
});
afterEach(() => vi.restoreAllMocks());

const words = () => screen.getByRole("textbox", { name: "Nội dung tin nhắn" });

describe("a talk about nothing yet", () => {
  it("offers the customer's design projects, each opening its own talk", () => {
    renderWithProviders(<ChatNewScreen projects={PROJECTS} />);
    expect(screen.getByRole("heading", { level: 1, name: "Quý khách muốn in gì?" })).toBeVisible();
    const shelf = within(screen.getByRole("region", { name: "Nhắn về một dự án thiết kế" }));
    expect(shelf.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/chat?projectId=p-1",
      "/chat?projectId=p-2",
    ]);
    expect(shelf.getByRole("link", { name: /Bộ ly quán Nhà Mình/ })).toBeInTheDocument();
  });

  it("shows a project by its own designs, and by the order of its talk where it has none", async () => {
    const order = { id: "x", kind: "ORDER", refId: ORDER_ID, label: "SO-1", status: "CONFIRMED" };
    talks = [conversationJson({ project: PROJECTS[0], contexts: [order] })];
    renderWithProviders(
      <ProjectDrawings
        value={(id, show) =>
          show(id === "p-1" ? null : [{ src: "/hinh-ve.webp", said: ["Ly giấy"] }])
        }
      >
        <ChatNewScreen projects={PROJECTS} />
      </ProjectDrawings>,
    );
    const pictureOf = (name: RegExp) =>
      screen.getByRole("link", { name }).querySelector("img")?.getAttribute("src");
    await waitFor(() => expect(pictureOf(/Nhà Mình/)).toContain("ly-tra.webp"));
    expect(pictureOf(/Tết/)).toContain("hinh-ve.webp");
  });

  it("before there is a project offers what we print, and writes the first words of the order", async () => {
    renderWithProviders(<ChatNewScreen />);
    const shelf = within(screen.getByRole("region", { name: "Chọn sản phẩm để bắt đầu" }));
    await userEvent.setup().click(shelf.getByRole("button", { name: /Ly giấy kraft/ }));
    expect(words()).toHaveValue("Tôi muốn in ly giấy kraft, số lượng ");
    expect(words()).toHaveFocus();
  });
});

describe("a talk about one of the customer's things", () => {
  it("names the project and offers sentences to begin with, still to be changed", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChatNewScreen kind="DESIGN_PROJECT" id="p-2" projects={PROJECTS} />);
    expect(screen.getByRole("heading", { level: 1, name: "Ly giấy Tết 2027" })).toBeVisible();
    const prompts = within(screen.getByRole("list", { name: "Câu mở đầu gợi ý" }));
    await user.click(prompts.getByRole("button", { name: "Xin báo giá cả dự án này." }));
    expect(words()).toHaveFocus();
    await user.keyboard(" Cần trước Tết.");
    expect(words()).toHaveValue("Xin báo giá cả dự án này. Cần trước Tết.");
    // Its own shelf would lead away from it.
    expect(screen.queryByRole("region", { name: /Nhắn về một dự án/ })).not.toBeInTheDocument();
  });

  it("of which no name is known says what kind it is", () => {
    renderWithProviders(<ChatNewScreen kind="CONTRACT" id="k-1" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Trao đổi về hợp đồng" }),
    ).toBeInTheDocument();
  });
});

describe("an account that may not begin a talk", () => {
  it("is told so, with whom to ask, and has nothing to write on", async () => {
    permissions = ["chat-conversations:READ"];
    renderWithProviders(<ChatNewScreen projects={PROJECTS} />);
    expect(
      await screen.findByText(/Tài khoản này chưa được mở cuộc trò chuyện/),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("textbox")).not.toBeInTheDocument());
  });
});

describe("a project nothing is designed in", () => {
  it("has a plain tile that says so, never a cup of ours", async () => {
    renderWithProviders(
      <ProjectDrawings value={(_, show) => show(null)}>
        <ChatNewScreen projects={PROJECTS} />
      </ProjectDrawings>,
    );
    const tile = screen.getByRole("link", { name: /Tết/ });
    await waitFor(() => expect(tile).toHaveTextContent("Chưa có bản thiết kế"));
    expect(tile.querySelector("img")).toBeNull();
  });
});

describe("a talk about one delivery of an order", () => {
  it("begins with that delivery, ready to be written on, and keeps what was written before", async () => {
    const user = userEvent.setup();
    const about = { kind: "ORDER", id: ORDER_ID, delivery: "2" };
    const Links = () => {
      const [other, setOther] = useState(false);
      return (
        <>
          <button onClick={() => setOther(true)}>lần 3</button>
          <ChatNewScreen {...about} {...(other ? { delivery: "3" } : { day: "2026-12-24" })} />
        </>
      );
    };
    renderWithProviders(<Links />);
    await waitFor(() => expect(words()).toHaveValue("Về lần giao 2 ngày 24/12/2026: "));
    await waitFor(() => expect(words()).toHaveFocus());
    await user.type(words(), "đến muộn");
    await user.click(screen.getByRole("button", { name: "lần 3" }));
    await waitFor(() => expect(words()).toHaveValue("Về lần giao 2 ngày 24/12/2026: đến muộn"));
  });

  it("names it without a day the link does not know, and writes nothing for a broken link", () => {
    expect(deliveryLeadOf("2", undefined)).toBe("Về lần giao 2: ");
    expect(deliveryLeadOf("2", "hôm qua")).toBe("Về lần giao 2: ");
    expect(deliveryLeadOf("<b>", "2026-12-24")).toBeNull();
  });
});
