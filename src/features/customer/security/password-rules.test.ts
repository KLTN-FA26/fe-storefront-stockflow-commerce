import { describe, expect, it } from "vitest";

import { newPasswordSchema } from "@/lib/auth/password-policy";

import { PASSWORD_RULES } from "./password-rules";

describe("PASSWORD_RULES", () => {
  it.each([
    "",
    "Short1",
    "newpassword1",
    "NEWPASSWORD1",
    "NewPassword",
    "NewPassword1",
    `Aa1${"x".repeat(69)}`,
    `Aa1${"x".repeat(70)}`,
  ])("ticks everything exactly when the policy accepts %j", (typed) => {
    expect(PASSWORD_RULES.every(({ met }) => met(typed))).toBe(
      newPasswordSchema.safeParse(typed).success,
    );
  });
});
