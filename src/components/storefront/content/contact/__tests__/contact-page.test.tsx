import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ContactPage } from "../../contact-page";

const session = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));

const page = <ContactPage phone={<p>(028) 3765 0000</p>} address={<p>Số 268</p>} />;
const at = (time: string) => vi.setSystemTime(new Date(`${time}+07:00`));

beforeEach(() => {
  vi.useFakeTimers();
  at("2026-12-24T17:29:40");
});
afterEach(() => {
  vi.useRealTimers();
  session.signedIn = false;
});

describe("the contact page", () => {
  it("says whether it is working hours, and says so again when they end", () => {
    render(page);
    expect(screen.getByRole("status")).toHaveTextContent("Trong giờ làm việc");
    expect(screen.getByText("Thứ Hai đến thứ Bảy, 08:00–17:30, giờ Việt Nam")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(30_000));
    expect(screen.getByRole("status")).toHaveTextContent("Ngoài giờ làm việc");
  });

  it("is made for every hour of the day on the server", () => {
    const served = document.createElement("div");
    served.innerHTML = renderToString(page);
    expect(served.querySelector("[role=status]")).toHaveTextContent("Giờ làm việc");
    expect(served.querySelector("[data-hours]")).toBeNull();
    // Without a script the lamp is lit; both pictures wait until they are seen.
    for (const picture of served.querySelectorAll("img"))
      expect(picture).toHaveAttribute("loading", "lazy");
  });

  it("sends for the picture of this hour before the page is laid out, and for no other", () => {
    const served = document.createElement("div");
    served.innerHTML = renderToString(page);
    const early = served.querySelector("[data-ground] > script")!.textContent!;
    const asked = (time: string) => {
      at(time);
      const parent = document.createElement("div");
      const append = vi.spyOn(document.head, "append").mockImplementation(() => {});
      vi.spyOn(document, "currentScript", "get").mockReturnValue({
        parentElement: parent,
      } as unknown as HTMLScriptElement);
      new Function(early)();
      const [link] = append.mock.lastCall as [HTMLLinkElement];
      vi.restoreAllMocks();
      return [parent.dataset.hours, decodeURIComponent(link.imageSrcset)];
    };
    expect(asked("2026-12-24T17:29:40")).toEqual([
      "in",
      expect.stringContaining("/s1-office-window.webp"),
    ]);
    expect(asked("2026-12-24T17:30:10")).toEqual([
      "out",
      expect.stringContaining("/s1-office-window-off.webp"),
    ]);
  });

  it("asks a visitor for an account and says the chat is behind the login", () => {
    render(page);
    expect(screen.getByRole("link", { name: "Mở tài khoản" })).toHaveAttribute(
      "href",
      "/mo-tai-khoan",
    );
    expect(screen.getByRole("link", { name: "đăng nhập" })).toHaveAttribute(
      "href",
      "/login?next=%2Fchat",
    );
    expect(screen.queryByRole("link", { name: "Chat tư vấn" })).not.toBeInTheDocument();
  });

  it("leads a customer to the chat, with what we aim at", () => {
    session.signedIn = true;
    render(page);
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute("href", "/chat");
    expect(screen.getByRole("heading", { name: /^Chat với/ }).parentElement).toHaveTextContent(
      /Mục tiêu của chúng tôi:.* 15 phút làm việc.* 2 ngày làm việc/,
    );
    // Which of the two is seen is the clock's choice (`data-hours`).
    expect(screen.getByText(/^Tin nhắn gửi ngoài giờ/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mở tài khoản" })).not.toBeInTheDocument();
  });
});
