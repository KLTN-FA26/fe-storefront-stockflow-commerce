import { afterEach, describe, expect, it } from "vitest";

import { sessionScript } from "../session-mark";

const run = (isMock = false) => {
  new Function(sessionScript(isMock))();
  return document.documentElement.dataset.session;
};
const base64Url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const signIn = (accessToken: string) =>
  localStorage.setItem(
    "stockflow-auth",
    JSON.stringify({ state: { isAuthenticated: true, tokens: { accessToken } } }),
  );
const tokenUntil = (seconds: number) =>
  `head.${base64Url({ exp: Math.round(Date.now() / 1000) + seconds, sub: "?>~" })}.sign`;

describe("the mark set before the first paint", () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.session;
  });

  it("takes everybody for a visitor who has no session, or one it cannot read", () => {
    expect(run()).toBe("visitor");
    localStorage.setItem("stockflow-auth", "not json");
    expect(run()).toBe("visitor");
  });

  it("knows a customer by a token that still holds", () => {
    signIn(tokenUntil(600));
    expect(run()).toBe("customer");
    signIn(tokenUntil(-1));
    expect(run()).toBe("visitor");
  });

  it("takes everybody for a customer where the data is made up", () => {
    expect(run(true)).toBe("customer");
  });
});
