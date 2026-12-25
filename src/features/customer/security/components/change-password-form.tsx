"use client";

import Link from "next/link";
import { useWatch } from "react-hook-form";

import { PasswordInput } from "@/components/shared/PasswordInput";
import { cta } from "@/components/storefront/cta";
import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { APP_ROUTES } from "@/constants";

import { FieldError } from "../../shared/field-error";
import { usePasswordChange } from "../use-password-change";
import { PasswordRules } from "./password-rules";

const FIELDS = [
  {
    name: "currentPassword",
    id: "current-password",
    label: "Mật khẩu hiện tại",
    fill: "current-password",
  },
  { name: "newPassword", id: "new-password", label: "Mật khẩu mới", fill: "new-password" },
  {
    name: "confirmNewPassword",
    id: "confirm-new-password",
    label: "Xác nhận mật khẩu mới",
    fill: "new-password",
  },
] as const;

/** Three fields, what the new password still needs under its own; beside them the way on for one who cannot fill the first. */
export function ChangePasswordForm() {
  const { form, saving, refusal, signedOut, submit } = usePasswordChange();
  const { errors, isDirty } = form.formState;
  const [typed, others] = useWatch({
    control: form.control,
    name: ["newPassword", "logoutOtherDevices"],
  });

  return (
    <div className="grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_28.5rem]">
      <form onSubmit={submit} noValidate className="max-w-[44rem] space-y-6">
        {refusal ? (
          <Notice urgent title="Chưa đổi được mật khẩu">
            {refusal}
          </Notice>
        ) : null}
        {signedOut !== null && !isDirty ? (
          <Notice title="Mật khẩu đã được đổi">
            {signedOut > 0 ? `${signedOut} thiết bị khác đã được đăng xuất. ` : null}
            Lần đăng nhập sau, Quý khách dùng mật khẩu mới.
          </Notice>
        ) : null}

        {FIELDS.map(({ name, id, label, fill }) => {
          const fault = errors[name]?.message;
          return (
            <div key={id} className="grid gap-2">
              <Label htmlFor={id}>{label}</Label>
              <PasswordInput
                id={id}
                autoComplete={fill}
                aria-invalid={Boolean(fault)}
                aria-describedby={
                  [fault ? `${id}-error` : null, name === "newPassword" ? "password-rules" : null]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                {...form.register(name)}
              />
              <FieldError id={`${id}-error`} message={fault} />
              {name === "newPassword" ? <PasswordRules typed={typed} /> : null}
            </div>
          );
        })}

        <div>
          <label className="text-support flex min-h-11 cursor-pointer items-center gap-3">
            <Checkbox
              checked={others}
              aria-describedby="other-devices-hint"
              onCheckedChange={(checked) =>
                form.setValue("logoutOtherDevices", checked === true, { shouldDirty: true })
              }
            />
            Đăng xuất khỏi các thiết bị khác
          </label>
          <p id="other-devices-hint" className="text-note text-ink-secondary pl-8">
            Thiết bị Quý khách đang dùng vẫn giữ đăng nhập.
          </p>
        </div>

        <Button type="submit" disabled={saving}>
          {saving ? "Đang cập nhật…" : "Cập nhật mật khẩu"}
        </Button>
      </form>
      <aside className="text-support max-w-[44rem] space-y-8 lg:pt-1">
        <section aria-labelledby="forgotten-heading" className="space-y-2">
          <h2 id="forgotten-heading" className="font-semibold">
            Quên mật khẩu hiện tại?
          </h2>
          <p className="text-pretty">Chúng tôi gửi liên kết đặt lại mật khẩu qua email.</p>
          <Link href={APP_ROUTES.forgotPassword} className={cta({ look: "outline" })}>
            Đặt lại qua email
          </Link>
        </section>
        <section aria-labelledby="known-heading" className="space-y-2">
          <h2 id="known-heading" className="font-semibold">
            Người khác biết mật khẩu?
          </h2>
          <p className="text-pretty">
            Quý khách đổi mật khẩu và chọn đăng xuất khỏi các thiết bị khác.
          </p>
        </section>
      </aside>
    </div>
  );
}
