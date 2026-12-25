/**
 * What the policy asks of a new password (`newPasswordSchema`), one thing at a time, so that each can be ticked off while
 * it is typed. A test holds the two together.
 */
export const PASSWORD_RULES = [
  { says: "10 đến 72 ký tự", met: (typed: string) => typed.length >= 10 && typed.length <= 72 },
  { says: "Chữ hoa", met: (typed: string) => /[A-Z]/.test(typed) },
  { says: "Chữ thường", met: (typed: string) => /[a-z]/.test(typed) },
  { says: "Chữ số", met: (typed: string) => /\d/.test(typed) },
] as const;
