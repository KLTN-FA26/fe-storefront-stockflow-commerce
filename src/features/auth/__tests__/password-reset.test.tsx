import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signOut } from "@/test/render";

import { ForgotPasswordScreen } from "../components/forgot-password-screen";
import { ResetPasswordScreen } from "../components/reset-password-screen";

const TOKEN = "B".repeat(64);
const STRONG = "MatKhauMoi2026";

beforeEach(() => signOut());

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("ForgotPasswordScreen (HOP-DONG-API-B §B1)", () => {
  const ask = async (email: string) => {
    await userEvent.type(screen.getByLabelText("Email đăng nhập"), email);
    await userEvent.click(screen.getByRole("button", { name: "Gửi liên kết đặt lại" }));
  };

  it("sends the e-mail and gives one answer that never says whether the account exists", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: null });
    renderWithProviders(<ForgotPasswordScreen />);
    await ask(" lan@congty.vn ");

    const status = await screen.findByRole("status");
    expect(post).toHaveBeenCalledWith("/customers/password-reset-requests", {
      email: "lan@congty.vn",
    });
    expect(status).toHaveTextContent("Nếu lan@congty.vn là email đăng nhập");
    expect(status).toHaveTextContent("30 phút");
    expect(screen.getByRole("link", { name: "Về trang đăng nhập" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("checks the e-mail before sending", async () => {
    const post = vi.spyOn(api, "post");
    renderWithProviders(<ForgotPasswordScreen />);
    await ask("khong-phai-email");
    expect(await screen.findByText("Email không hợp lệ")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("says when to try again after the rate limit, and lets the customer ask again after sending", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValueOnce(new ApiError(429, "RATE_LIMITED", "Too many requests"))
      .mockResolvedValue({ data: null });
    renderWithProviders(<ForgotPasswordScreen />);
    await ask("lan@congty.vn");
    expect(await screen.findByRole("alert")).toHaveTextContent("đợi vài phút");

    await userEvent.click(screen.getByRole("button", { name: "Gửi liên kết đặt lại" }));
    await screen.findByRole("status");
    await userEvent.click(screen.getByRole("button", { name: "gửi lại" }));
    expect(screen.getByLabelText("Email đăng nhập")).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });
});

describe("ResetPasswordScreen", () => {
  const openLink = (hash: string) =>
    window.history.replaceState(null, "", `/portal/reset-password${hash}`);
  const fill = async (password: string, confirm = password) => {
    await userEvent.type(screen.getByLabelText("Mật khẩu mới"), password);
    await userEvent.type(screen.getByLabelText("Nhập lại mật khẩu"), confirm);
    await userEvent.click(screen.getByRole("button", { name: "Lưu mật khẩu mới" }));
  };

  it("reads the token from the fragment, takes it out of the address bar and sends it in the body", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: null });
    openLink(`#token=${TOKEN}`);
    renderWithProviders(<ResetPasswordScreen />);
    expect(await screen.findByRole("heading", { name: "Đặt mật khẩu mới" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");

    await fill(STRONG);
    expect(await screen.findByRole("heading", { name: "Đã đặt mật khẩu mới" })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/customers/password-reset", {
      token: TOKEN,
      password: STRONG,
    });
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
  });

  it("holds a password the policy refuses, and a confirmation that does not match", async () => {
    const post = vi.spyOn(api, "post");
    openLink(`#token=${TOKEN}`);
    renderWithProviders(<ResetPasswordScreen />);
    await screen.findByRole("heading", { name: "Đặt mật khẩu mới" });
    await fill("ngan", "khac");
    expect(await screen.findByText("Mật khẩu nhập lại không khớp")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the unusable-link state without a token, with a way to ask for a new one", async () => {
    openLink("");
    renderWithProviders(<ResetPasswordScreen />);
    expect(
      await screen.findByRole("heading", { name: "Liên kết đặt lại không dùng được" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gửi liên kết mới" })).toHaveAttribute(
      "href",
      "/portal/forgot-password",
    );
  });

  it("turns a used or expired link into the same state", async () => {
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(400, "PASSWORD_RESET_INVALID", "This password reset link is invalid"),
    );
    openLink(`#token=${TOKEN}`);
    renderWithProviders(<ResetPasswordScreen />);
    await screen.findByRole("heading", { name: "Đặt mật khẩu mới" });
    await fill(STRONG);
    expect(
      await screen.findByRole("heading", { name: "Liên kết đặt lại không dùng được" }),
    ).toBeInTheDocument();
  });

  it("keeps the form when only the password was refused", async () => {
    vi.spyOn(api, "post").mockRejectedValue(new ApiError(400, "VALIDATION_FAILED", "weak"));
    openLink(`#token=${TOKEN}`);
    renderWithProviders(<ResetPasswordScreen />);
    await screen.findByRole("heading", { name: "Đặt mật khẩu mới" });
    await fill(STRONG);
    expect(await screen.findByRole("alert")).toHaveTextContent("10–72 ký tự");
    expect(screen.getByRole("button", { name: "Lưu mật khẩu mới" })).toBeInTheDocument();
  });
});
