"use client";

import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { formatTime } from "@/lib/format/date";

import { ContractCodeField } from "./contract-code-field";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { otpDtoSchema, SigningInput } from "../contract-signing-schemas";

function resendLabel(pending: boolean, seconds: number | null) {
  if (pending) return "Đang gửi mã…";
  return seconds ? `Gửi lại mã sau ${seconds} giây` : "Gửi lại mã";
}

/** The second step of signing: the code from the e-mail, how long it lasts, and a new one when it does not come. */
export function ContractOtpStep({
  otp,
  form,
  attemptsLeft,
  pending,
  locked = false,
  onResend,
  expiredByServer,
  children,
}: {
  otp: z.infer<typeof otpDtoSchema>;
  form: UseFormReturn<SigningInput>;
  attemptsLeft: number | undefined;
  pending: boolean;
  /** 429 CONTRACT_OTP_LOCKED: neither a new code nor another try until Sales extend the deadline. */
  locked?: boolean;
  onResend: () => void;
  expiredByServer: boolean;
  /** Why the last try was refused, over the buttons. */
  children?: ReactNode;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const code = useWatch({ control: form.control, name: "otp" });
  const resendSeconds = otp.resendAfter
    ? Math.max(0, Math.ceil((Date.parse(otp.resendAfter) - now) / 1000))
    : null;
  const expired = expiredByServer || Boolean(otp.expiresAt && Date.parse(otp.expiresAt) <= now);
  const spent = expired || attemptsLeft === 0;
  return (
    <>
      <p className="text-pretty">
        Mã đã gửi tới <span className="font-semibold">{otp.sentTo ?? "email của Quý khách"}</span>
        {otp.expiresAt ? `, dùng được đến ${formatTime(otp.expiresAt)}.` : "."}
      </p>
      <div className="space-y-2">
        <Label htmlFor="contract-otp">Mã xác thực gồm 6 chữ số</Label>
        <ContractCodeField
          id="contract-otp"
          value={code}
          error={form.formState.errors.otp?.message}
          onChange={(digits) =>
            form.setValue("otp", digits, { shouldValidate: form.formState.isSubmitted })
          }
        />
        <div className="text-note text-ink-secondary flex flex-wrap items-center gap-x-5">
          {attemptsLeft !== undefined ? <p role="status">Còn {attemptsLeft} lần nhập mã.</p> : null}
          <Button
            type="button"
            variant="link"
            className="tabular-nums"
            disabled={locked || pending || resendSeconds === null || resendSeconds > 0}
            onClick={onResend}
          >
            {resendLabel(pending, resendSeconds)}
          </Button>
        </div>
        {!locked && spent ? (
          <p role="status" className="text-danger-ink text-note">
            Mã đã hết hạn hoặc hết lượt nhập. Vui lòng gửi mã mới.
          </p>
        ) : null}
        {resendSeconds === null ? (
          <p className="text-ink-secondary text-note">
            Chưa biết khi nào gửi lại được mã. Vui lòng nhắn cho chúng tôi.
          </p>
        ) : null}
      </div>
      {children}
      <DialogFooter>
        <Button type="submit" disabled={locked || pending || spent}>
          {pending ? "Đang xác thực…" : "Xác thực và ký hợp đồng"}
        </Button>
      </DialogFooter>
    </>
  );
}
