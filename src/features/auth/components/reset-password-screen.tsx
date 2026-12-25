"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IntentLink as Link } from "@/components/storefront/intent-link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, KeyRound, Loader2, TriangleAlert, type LucideIcon } from "lucide-react";

import { APP_ROUTES } from "@/constants";
import { Alert } from "@/components/shared";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { AuthHeading } from "@/components/storefront/auth/auth-heading";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useHydrated } from "@/hooks/use-hydrated";

import { resetPassword } from "../api";
import { describeResetPasswordError, isResetLinkInvalid } from "../errors";
import { resetPasswordFormSchema, type ResetPasswordFormValues } from "../schemas";
import { RESET_LINK_MINUTES } from "./forgot-password-screen";

/** The reset token, from the link's fragment (`#token=…`): a fragment never reaches a server or an access log. */
function readToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token")?.trim();
  return token ? token : null;
}

type Outcome = "form" | "invalid" | "done";

/**
 * `/portal/reset-password`, the page the reset e-mail opens: the customer chooses a new password under the same policy
 * as activation. The BE signs every session of the account out, so the customer signs in again afterwards.
 */
export function ResetPasswordScreen() {
  const hydrated = useHydrated();
  const [token] = useState(readToken);
  const [outcome, setOutcome] = useState<Outcome>(token ? "form" : "invalid");

  // The secret has been read: take it out of the address bar and the history entry.
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  if (!hydrated) return <div className="min-h-64 w-full" aria-busy="true" />;

  if (outcome === "invalid" || !token) {
    return (
      <Panel
        icon={TriangleAlert}
        title="Liên kết đặt lại không dùng được"
        body={`Liên kết sai, đã dùng, đã có liên kết mới hơn hoặc đã quá ${RESET_LINK_MINUTES} phút.`}
      >
        <Button asChild className="min-h-11 w-full rounded-[var(--r-md)]">
          <Link href={APP_ROUTES.forgotPassword}>Gửi liên kết mới</Link>
        </Button>
        <BackToLogin />
      </Panel>
    );
  }

  if (outcome === "done") {
    return (
      <Panel icon={CircleCheck} title="Đã đặt mật khẩu mới">
        <div role="status">
          <Alert tone="info" title="Đăng nhập lại bằng mật khẩu mới.">
            Các phiên đăng nhập khác của tài khoản đã được đăng xuất.
          </Alert>
        </div>
        <Button asChild className="min-h-11 w-full rounded-[var(--r-md)]">
          <Link href={APP_ROUTES.login}>Đăng nhập</Link>
        </Button>
      </Panel>
    );
  }

  return (
    <Panel icon={KeyRound} title="Đặt mật khẩu mới">
      <ResetPasswordForm
        token={token}
        onDone={() => setOutcome("done")}
        onInvalidLink={() => setOutcome("invalid")}
      />
    </Panel>
  );
}

function ResetPasswordForm({
  token,
  onDone,
  onInvalidLink,
}: {
  token: string;
  onDone: () => void;
  onInvalidLink: () => void;
}) {
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setError(undefined);
    try {
      await resetPassword({ token, password });
    } catch (failure) {
      if (isResetLinkInvalid(failure)) return onInvalidLink();
      return setError(describeResetPasswordError(failure));
    }
    onDone();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="reset-password">Mật khẩu mới</Label>
        <PasswordInput
          id="reset-password"
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "reset-password-error" : "reset-password-hint"}
          {...register("password")}
        />
        {errors.password ? (
          <p id="reset-password-error" role="alert" className="text-danger-ink text-sm">
            {errors.password.message}
          </p>
        ) : (
          <p id="reset-password-hint" className="text-ink-tertiary text-xs">
            10–72 ký tự, có chữ hoa, chữ thường và chữ số.
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reset-confirm">Nhập lại mật khẩu</Label>
        <PasswordInput
          id="reset-confirm"
          autoComplete="new-password"
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={errors.confirmPassword ? "reset-confirm-error" : undefined}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword ? (
          <p id="reset-confirm-error" role="alert" className="text-danger-ink text-sm">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      {error ? (
        <div role="alert">
          <Alert tone="danger" title="Chưa đặt được mật khẩu.">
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
          <KeyRound aria-hidden className="size-4" />
        )}
        {isSubmitting ? "Đang lưu..." : "Lưu mật khẩu mới"}
      </Button>
    </form>
  );
}

function Panel({
  icon,
  title,
  body,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  children: ReactNode;
}) {
  return (
    <div className="w-full space-y-7">
      <AuthHeading icon={icon} title={title} description={body} />
      {children}
    </div>
  );
}

function BackToLogin() {
  return (
    <p className="text-center text-sm">
      <Link
        href={APP_ROUTES.login}
        className="text-accent focus-visible:ring-accent rounded-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
      >
        Về trang đăng nhập
      </Link>
    </p>
  );
}
