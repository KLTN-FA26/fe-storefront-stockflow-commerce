import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ChatHeaderLink } from "../components/chat-entry";
import { ChatThreadScreen } from "../components/chat-thread-screen";
import { personName } from "../deal-schemas";

import {
  CONVERSATION_ID,
  cardMessageJson,
  conversationJson,
  messageJson,
  quotePayload,
} from "./fixtures";

let pathname = "/chat";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => pathname,
}));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:READ", "chat-conversations:UPDATE"],
  dataScope: "OWN",
};

/** What the BE answers a read of the conversation with; everything else reads well. */
let conversation: () => unknown;
let items: unknown[];

beforeEach(() => {
  pathname = "/chat";
  conversation = () => conversationJson();
  items = [messageJson({ id: "m-1", seq: 1, body: "Xin chào" })];
  vi.spyOn(api, "post").mockResolvedValue({ data: { conversationId: CONVERSATION_ID, seq: 1 } });
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") return { data: PERMISSIONS };
    if (url.endsWith("/unread-count")) return { data: { conversations: 1, messages: 4 } };
    if (url.endsWith("/messages")) return { data: { items, lastSeq: items.length } };
    return { data: conversation() };
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const open = () => renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);

describe("a talk that cannot be shown", () => {
  it.each([
    ["is not there or not theirs", 404, "CHAT_CONVERSATION_NOT_FOUND"],
    ["has an address that is none", 400, "VALIDATION_ERROR"],
  ])(
    "because it %s: says so and offers a new one, nothing to try again",
    async (_, status, code) => {
      conversation = () => {
        throw new ApiError(status, code, "nope");
      };
      open();
      expect(
        await screen.findByRole("heading", { name: "Không có cuộc trò chuyện này" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Cuộc trò chuyện mới" })).toHaveAttribute(
        "href",
        "/chat/new",
      );
      expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
    },
  );

  it("because it could not be read: may be asked for again, and is there then", async () => {
    conversation = () => {
      throw new ApiError(500, "INTERNAL_ERROR", "down");
    };
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa mở được cuộc trò chuyện");
    conversation = () => conversationJson();
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Xin chào")).toBeInTheDocument();
  });
});

describe("a settled paper in the talk", () => {
  it("is one line; opened it is the paper again, and folds back", async () => {
    items = [cardMessageJson("QUOTE", quotePayload({ status: "CONVERTED" }), {}, { seq: 1 })];
    open();
    const line = await screen.findByRole("button", {
      expanded: false,
      name: /^Báo giá BG-20261118-0001, đã chấp nhận/,
    });
    expect(screen.queryByRole("region", { name: /^Báo giá/ })).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(line);
    expect(screen.getByRole("region", { name: /^Báo giá BG-20261118-0001/ })).toBeInTheDocument();
    expect(line).toHaveAttribute("aria-expanded", "true");
    expect(line).toHaveTextContent("Thu gọn");
    await user.click(line);
    expect(screen.queryByRole("region", { name: /^Báo giá/ })).not.toBeInTheDocument();
  });
});

describe("rating a talk that is over", () => {
  it("asks for the stars alone; the rest comes once one is chosen, with the keyboard too", async () => {
    conversation = () => conversationJson({ status: "RESOLVED", canRate: true });
    open();
    const stars = within(await screen.findByRole("radiogroup", { name: "Số sao đánh giá" }));
    expect(stars.getAllByRole("radio")).toHaveLength(5);
    expect(screen.queryByRole("button", { name: "Gửi đánh giá" })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(stars.getByRole("radio", { name: "3 sao" }));
    await user.keyboard("{ArrowRight}");
    expect(stars.getByRole("radio", { name: "4 sao" })).toBeChecked();
    await user.type(screen.getByRole("textbox", { name: "Nhận xét, nếu có" }), "Trả lời nhanh");
    await user.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`/chat/me/conversations/${CONVERSATION_ID}/csat`, {
        score: 4,
        comment: "Trả lời nhanh",
      }),
    );
  });
});

describe("the chat in the header", () => {
  const link = () => screen.findByRole("link", { name: /^Chat tư vấn/ });

  it("counts what is unread, and is marked on every page of the chat", async () => {
    signIn();
    pathname = `/chat/${CONVERSATION_ID}`;
    renderWithProviders(<ChatHeaderLink className="" />);
    expect(await link()).toHaveAttribute("aria-current", "page");
    expect(
      await screen.findByRole("link", { name: "Chat tư vấn, 4 tin nhắn chưa đọc" }),
    ).toHaveAttribute("href", "/chat");
  });

  it.each(["/account/orders", "/chat-lieu"])("is not marked on %s", async (elsewhere) => {
    pathname = elsewhere;
    renderWithProviders(<ChatHeaderLink className="" />);
    expect(await link()).not.toHaveAttribute("aria-current");
  });
});

it("one of ours is called by name, without the trade our own lists add to it", () => {
  expect(personName.parse("Nguyễn Minh (Sale)")).toBe("Nguyễn Minh");
  expect(personName.parse("Trần An")).toBe("Trần An");
  expect(personName.parse(undefined)).toBeNull();
});
