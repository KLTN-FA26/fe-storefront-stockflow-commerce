"use client";

import { useState } from "react";
import { IntentLink as Link } from "@/components/storefront/intent-link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Loader2, MailCheck, Send } from "lucide-react";

import { APP_ROUTES } from "@/constants";
import { Alert } from "@/components/shared";
import { AuthHeading } from "@/components/storefront/auth/auth-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { requestPasswordReset } from "../api";
import { describeForgotPasswordError } from "../errors";
import { forgotPasswordFormSchema, type ForgotPasswordFormValues } from "../schemas";

/** How long a reset link lives (BE `stockflow.identity.password-reset.lifetime`, HOP-DONG-API-B §B1). */
export const RESET_LINK_MINUTES = 30;

/**
 * `/portal/forgot-password`: the customer types the e-mail they sign in with and the BE mails a reset link if it
 * belongs to an active customer account. The page answers the same for every e-mail, so it never tells a visitor
 * whether an account exists.
 */
export function ForgotPasswordScreen() {
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setError(undefined);
    try {
      await requestPasswordReset(email);
      setSentTo(email);
    } catch (failure) {
      setError(describeForgotPasswordError(failure));
    }
  });

  if (sentTo) {
    return (
      <div className="w-full space-y-7">
        <AuthHeading icon={MailCheck} title="Kiểm tra email" />
        <div role="status">
          <Alert tone="info" title="Yêu cầu đã được gửi.">
            Nếu <span className="font-medium break-all">{sentTo}</span> là email đăng nhập của một
            tài khoản đang dùng, Quý khách sẽ nhận được liên kết đặt lại mật khẩu. Liên kết dùng một
            lần, trong {RESET_LINK_MINUTES} phút.
          </Alert>
        </div>
        <Button asChild className="min-h-11 w-full rounded-[var(--r-md)]">
          <Link href={APP_ROUTES.login}>Về trang đăng nhập</Link>
        </Button>
        <p className="text-ink-tertiary text-center text-xs">
          Không thấy email? Xem cả thư mục thư rác, hoặc{" "}
          <button
            type="button"
            onClick={() => setSentTo(undefined)}
            className="text-accent focus-visible:ring-accent rounded-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            gửi lại
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-7">
      <AuthHeading
        icon={KeyRound}
        title="Quên mật khẩu"
        description="Quý khách nhập email dùng để đăng nhập. Chúng tôi gửi liên kết đặt lại mật khẩu về email đó."
      />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Email đăng nhập</Label>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            className="min-h-11"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "forgot-email-error" : undefined}
            {...register("email")}
          />
          {errors.email ? (
            <p id="forgot-email-error" role="alert" className="text-danger-ink text-sm">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        {error ? (
          <div role="alert">
            <Alert tone="danger" title="Chưa gửi được.">
              {error}
            </Alert>
          </div>
        ) : null}

        <Button
          type="submit"
          className="min-h-11 w-full rounded-[var(--r-md)]"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <Send aria-hidden className="size-4" />
          )}
          {isSubmitting ? "Đang gửi..." : "Gửi liên kết đặt lại"}
        </Button>
      </form>
      <p className="text-center text-sm">
        <Link
          href={APP_ROUTES.login}
          className="text-accent focus-visible:ring-accent rounded-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          Về trang đăng nhập
        </Link>
      </p>
    </div>
  );
}
