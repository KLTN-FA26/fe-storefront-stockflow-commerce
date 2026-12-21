import { api } from "@/lib/api/client";

import {
  activationRequestSchema,
  activationResponseSchema,
  passwordResetRequestSchema,
  type ActivationRequest,
  type PasswordResetRequest,
} from "./schemas";

/**
 * Redeem a portal invitation: anonymous (the contact has no password yet), 10 a minute per IP. Answers the e-mail the
 * account signs in with; signing in is the login endpoint's job.
 */
export async function activatePortalAccount(request: ActivationRequest): Promise<string> {
  const { data } = await api.post<unknown>(
    "/customers/portal-activation",
    activationRequestSchema.parse(request),
  );
  return activationResponseSchema.parse(data).email;
}

/**
 * Ask for a password reset link (HOP-DONG-API-B §B1): anonymous, 5 per 5 minutes per IP. The BE answers 202 with no
 * data for every e-mail, so nothing here can tell whether an account exists.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await api.post("/customers/password-reset-requests", { email });
}

/** Set a new password with the link's token: anonymous, 10 a minute per IP. Every session of the account ends. */
export async function resetPassword(request: PasswordResetRequest): Promise<void> {
  await api.post("/customers/password-reset", passwordResetRequestSchema.parse(request));
}
