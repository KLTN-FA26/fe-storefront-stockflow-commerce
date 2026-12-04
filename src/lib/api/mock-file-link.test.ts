import { afterEach, describe, expect, it, vi } from "vitest";

import { downloadableMockLink } from "./mock-file-link";

const link = (url: string) => ({ status: 200, data: { success: true, data: { url } } });
const original = URL.createObjectURL;

afterEach(() => {
  URL.createObjectURL = original;
});

describe("downloadableMockLink (UX round 3: the contract PDF must not navigate the tab away)", () => {
  it("swaps a made-up host's link for a same-origin object URL in a browser", () => {
    const createObjectURL = vi.fn(() => "blob:http://localhost/1");
    URL.createObjectURL = createObjectURL;
    const out = downloadableMockLink(link("https://files.example/contracts/HD-1.pdf"));
    expect(out).toEqual(link("blob:http://localhost/1"));
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
  });

  it("leaves other links and refusals alone", () => {
    const createObjectURL = vi.fn(() => "blob:x");
    URL.createObjectURL = createObjectURL;
    const other = link("/stockflowcommerce-icon.svg");
    expect(downloadableMockLink(other)).toBe(other);
    const refusal = { status: 404, data: { success: false, errorCode: "NOT_FOUND" } };
    expect(downloadableMockLink(refusal)).toBe(refusal);
    expect(createObjectURL).not.toHaveBeenCalled();
  });
});
