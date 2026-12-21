import { z } from "zod";

import { newPasswordSchema } from "@/lib/auth/password-policy";

// BE LoginRequest: both fields @NotBlank. A customer signs in with the username of their account (the seed's
// `demo.khachhang`), which need not be an e-mail: the field is plain text (WF-02 audit).
// The password is sent as typed (no trim): a space can be part of it, and the BE checks the rest.
export const loginFormSchema = z.object({
  username: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

/**
 * Portal activation (BE `POST /customers/portal-activation`, SCRUM-450): the contact Sales invited sets the password
 * of the account the invitation names. The confirmation is the form's alone; only the password is sent.
 */
export const activationFormSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu nhập lại không khớp",
  });

export type ActivationFormValues = z.infer<typeof activationFormSchema>;

/** BE `ActivatePortalAccountRequest`: token ≤ 128, password ≤ 72, both @NotBlank. Sent in the body, never the URL. */
export const activationRequestSchema = z.object({
  token: z.string().min(1).max(128),
  password: newPasswordSchema,
});

export type ActivationRequest = z.infer<typeof activationRequestSchema>;

/** "Quên mật khẩu?": the e-mail the account signs in with. The BE answers the same whether it exists or not. */
export const forgotPasswordFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập email")
    .max(254, "Tối đa 254 ký tự")
    .pipe(z.email("Email không hợp lệ")),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

/** The new password of a reset: the same policy and confirmation as activation. */
export const resetPasswordFormSchema = activationFormSchema;
export type ResetPasswordFormValues = ActivationFormValues;

/** BE password reset body (HOP-DONG-API-B §B1): token ≤ 128 from the link's fragment, password ≤ 72. */
export const passwordResetRequestSchema = z.object({
  token: z.string().min(1).max(128),
  password: newPasswordSchema,
});

export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

/** BE `PortalActivationResponse`: the e-mail the account now signs in with (it is also the username). No token. */
export const activationResponseSchema = z.object({ email: z.string().min(1) });
