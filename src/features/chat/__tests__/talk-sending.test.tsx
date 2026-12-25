import { act, createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { ChatThreadScreen } from "../components/chat-thread-screen";

import { CONVERSATION_ID, conversationJson, messageJson } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/chat",
}));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:READ", "chat-conversations:UPDATE"],
  dataScope: "OWN",
};
const post = vi.fn();

/** The BE's own copy of what was sent, as it answers a text or a file. */
const copyOf = (body: unknown, seq: number) => {
  const sent =
    body instanceof FormData
      ? { body: body.get("caption"), clientMessageId: body.get("clientMessageId") }
      : {
          body: (body as { text: string }).text,
          clientMessageId: (body as { clientMessageId: string }).clientMessageId,
        };
  return messageJson({ id: `sent-${seq}`, seq, senderType: "CUSTOMER", senderId: "c", ...sent });
};

beforeEach(() => {
  let seq = 1;
  post.mockReset();
  post.mockImplementation(async (url: string, body: unknown) => {
    if (url.endsWith("/read")) return { data: { conversationId: CONVERSATION_ID, seq: 1 } };
    seq += 1;
    return { data: copyOf(body, seq) };
  });
  vi.spyOn(api, "post").mockImplementation(post);
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") return { data: PERMISSIONS };
    if (url.endsWith("/messages")) {
      return {
        data: { items: [messageJson({ id: "m-1", seq: 1, body: "Xin chào" })], lastSeq: 1 },
      };
    }
    return { data: conversationJson() };
  });
});
afterEach(() => vi.restoreAllMocks());

const words = () => screen.getByRole("textbox", { name: "Nội dung tin nhắn" });
const log = () => screen.getByRole("log");
const sends = () =>
  post.mock.calls.filter(([url]) => !String(url).endsWith("/read")) as [string, unknown][];

async function open() {
  renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
  await screen.findByText("Xin chào");
  return userEvent.setup();
}

const picture = (name = "ly-do.png") => new File(["x"], name, { type: "image/png" });
const paper = (name = "logo.pdf") => new File(["x"], name, { type: "application/pdf" });

describe("a message sent", () => {
  it("stands in the talk at once as being sent, and the caret stays where one writes", async () => {
    const user = await open();
    let answer: (value: unknown) => void = () => undefined;
    const waiting = new Promise((resolve) => (answer = resolve));
    const first = post.getMockImplementation()!;
    post.mockImplementation(async (url: string, body: unknown) => {
      if (!url.endsWith("/read")) await waiting;
      return first(url, body);
    });
    await user.type(words(), "Đặt thêm 20 thùng{Enter}");
    expect(within(log()).getByText("Đặt thêm 20 thùng")).toBeInTheDocument();
    expect(log()).toHaveTextContent("đang gửi");
    expect(words()).toHaveValue("");
    expect(words()).toHaveFocus();
    await act(async () => answer(null));
    // The BE's own copy takes its place: never twice.
    await waitFor(() => expect(log()).toHaveTextContent("đã gửi"));
    expect(within(log()).getAllByText("Đặt thêm 20 thùng")).toHaveLength(1);
  });

  it("Shift and Enter begin a line, and nothing written sends nothing", async () => {
    const user = await open();
    await user.type(words(), "{Enter}");
    expect(sends()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Gửi tin nhắn" })).toBeDisabled();
    await user.type(words(), "Dòng một{Shift>}{Enter}{/Shift}Dòng hai");
    expect(words()).toHaveValue("Dòng một\nDòng hai");
    expect(sends()).toHaveLength(0);
  });

  it("may be mended in its middle: the caret stays where one types", async () => {
    const user = await open();
    await user.type(words(), "Đặt 20 thùng ly");
    await user.type(words(), "0 hoặc 30", { initialSelectionStart: 5, initialSelectionEnd: 5 });
    expect(words()).toHaveValue("Đặt 20 hoặc 300 thùng ly");
  });

  it("takes a letter struck over at once, as the Vietnamese keyboards do it", async () => {
    await open();
    const field = words() as HTMLTextAreaElement;
    // "a" and "a" make "â": the keyboard strikes the first out and writes the other in the same breath.
    fireEvent.change(field, { target: { value: "câ" } });
    fireEvent.change(field, { target: { value: field.value.slice(0, -1) } });
    fireEvent.change(field, { target: { value: `${field.value}ầ` } });
    expect(field).toHaveValue("cầ");
  });

  it("that failed keeps its place and its reason; sent again it is the same message to the BE", async () => {
    const user = await open();
    const first = post.getMockImplementation()!;
    post.mockImplementation(async (url: string, body: unknown) => {
      if (url.endsWith("/read")) return first(url, body);
      throw new ApiError(0, "NETWORK_ERROR", "offline");
    });
    await user.type(words(), "Có giao chủ nhật không?{Enter}");
    const failed = await within(log()).findByRole("alert");
    expect(failed.textContent).toMatch(/\S.*Gửi lại/);
    expect(within(log()).getByText("Có giao chủ nhật không?")).toBeInTheDocument();

    post.mockImplementation(first);
    await user.click(within(failed).getByRole("button", { name: "Gửi lại" }));
    await waitFor(() => expect(sends()).toHaveLength(2));
    const [one, two] = sends().map(([, body]) => body as { clientMessageId: string });
    expect(two?.clientMessageId).toBe(one?.clientMessageId);
    await waitFor(() => expect(within(log()).queryByRole("alert")).not.toBeInTheDocument());
  });

  it("that failed may be dropped", async () => {
    const user = await open();
    const first = post.getMockImplementation()!;
    post.mockImplementation(async (url: string, body: unknown) => {
      if (url.endsWith("/read")) return first(url, body);
      throw new ApiError(0, "NETWORK_ERROR", "offline");
    });
    await user.type(words(), "Thôi khỏi{Enter}");
    await user.click(await screen.findByRole("button", { name: "Bỏ tin này" }));
    expect(within(log()).queryByText("Thôi khỏi")).not.toBeInTheDocument();
    expect(sends()).toHaveLength(1);
  });
});

describe("files with a message", () => {
  const chosen = () => screen.getByRole("list", { name: "Tệp sẽ gửi" });

  it("are seen before they go, and can be taken out again", async () => {
    const user = await open();
    await user.upload(screen.getByLabelText("Chọn ảnh hoặc tệp PDF"), [picture(), paper()]);
    expect(within(chosen()).getByRole("img", { name: "ly-do.png" })).toBeInTheDocument();
    expect(chosen()).toHaveTextContent("logo.pdf");
    await user.click(screen.getByRole("button", { name: "Bỏ tệp logo.pdf" }));
    expect(chosen()).not.toHaveTextContent("logo.pdf");
    expect(sends()).toHaveLength(0);
  });

  it("go one by one, the words with the first of them", async () => {
    const user = await open();
    await user.upload(screen.getByLabelText("Chọn ảnh hoặc tệp PDF"), [picture(), paper()]);
    await user.type(words(), "Logo và ảnh mẫu{Enter}");
    await waitFor(() => expect(sends()).toHaveLength(2));
    const [one, two] = sends().map(([url, body]) => {
      expect(url).toMatch(/\/attachments$/);
      return body as FormData;
    });
    expect((one?.get("file") as File).name).toBe("ly-do.png");
    expect(one?.get("caption")).toBe("Logo và ảnh mẫu");
    expect((two?.get("file") as File).name).toBe("logo.pdf");
    expect(two?.get("caption")).toBeNull();
    expect(screen.queryByRole("list", { name: "Tệp sẽ gửi" })).not.toBeInTheDocument();
  });

  it("may be dropped anywhere on the talk, or pasted into the words", async () => {
    await open();
    const sheet = log();
    fireEvent.dragEnter(sheet, { dataTransfer: { types: ["Files"], files: [] } });
    expect(screen.getByText("Thả tệp vào đây")).toBeInTheDocument();
    fireEvent.drop(sheet, { dataTransfer: { types: ["Files"], files: [picture("keo-vao.png")] } });
    expect(screen.queryByText("Thả tệp vào đây")).not.toBeInTheDocument();
    expect(within(chosen()).getByRole("img", { name: "keo-vao.png" })).toBeInTheDocument();

    const paste = createEvent.paste(words(), {
      clipboardData: { files: [picture("dan-vao.png")], types: ["Files"] },
    });
    fireEvent(words(), paste);
    expect(within(chosen()).getByRole("img", { name: "dan-vao.png" })).toBeInTheDocument();
  });

  it("that cannot be sent are left out and said why", async () => {
    await open();
    fireEvent.change(screen.getByLabelText("Chọn ảnh hoặc tệp PDF"), {
      target: { files: [new File(["x"], "bang-gia.xlsx", { type: "application/vnd.ms-excel" })] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Chỉ gửi được ảnh JPEG, PNG, WebP hoặc tệp PDF.",
    );
    expect(screen.queryByRole("list", { name: "Tệp sẽ gửi" })).not.toBeInTheDocument();
  });
});
