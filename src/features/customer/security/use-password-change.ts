import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";

import { describeBeRefusal } from "@/lib/api/describe-error";

import { useChangePassword } from "./mutations";
import { changePasswordSchema, type ChangePasswordFormValues } from "./schemas";

import type { ApiError } from "@/lib/api/error";

const OWN_FIELDS = ["currentPassword", "newPassword"] as const;

/** Refusals that belong under a field, in the portal's own words. */
const FIELD_REFUSALS: Record<string, { field: (typeof OWN_FIELDS)[number]; says: string }> = {
  INVALID_CURRENT_PASSWORD: { field: "currentPassword", says: "Mật khẩu hiện tại không đúng" },
  PASSWORD_UNCHANGED: {
    field: "newPassword",
    says: "Mật khẩu mới phải khác mật khẩu hiện tại",
  },
};

/** The change of a password: what is typed, what the BE refuses and where that is said, and what it did when it worked. */
export function usePasswordChange() {
  const change = useChangePassword();
  const [refusal, setRefusal] = useState<string | null>(null);
  /** How many other devices the last change signed out; null while nothing has been changed. */
  const [signedOut, setSignedOut] = useState<number | null>(null);
  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
      logoutOtherDevices: false,
    },
    mode: "onBlur",
  });

  const refused = (error: ApiError) => {
    const known = FIELD_REFUSALS[error.code];
    if (known) return form.setError(known.field, { type: "server", message: known.says });
    if (error.code === "VALIDATION_FAILED") {
      const said = error.fieldErrors ?? {};
      let placed = false;
      for (const field of OWN_FIELDS) {
        const message = said[field];
        if (!message) continue;
        form.setError(field, { type: "server", message });
        placed = true;
      }
      if (placed) return;
    }
    setRefusal(
      error.code === "RATE_LIMITED"
        ? "Quý khách đã thử quá nhiều lần. Vui lòng thử lại sau."
        : describeBeRefusal(error),
    );
  };

  const save = form.handleSubmit(({ currentPassword, newPassword, logoutOtherDevices }) => {
    if (change.isPending) return;
    setRefusal(null);
    setSignedOut(null);
    change.mutate(
      { currentPassword, newPassword, logoutOtherDevices },
      {
        onSuccess: ({ revokedSessions }) => {
          form.reset();
          setSignedOut(logoutOtherDevices ? revokedSessions : 0);
        },
        onError: refused,
      },
    );
  });

  return {
    form,
    saving: change.isPending,
    refusal,
    signedOut,
    submit: (event: FormEvent<HTMLFormElement>) => void save(event),
  };
}
