import { describe, expect, it } from "vitest";

import { INKS } from "@/components/storefront/home/cup-demo-artwork";
import { FACTS } from "@/content/facts";

import { type Answer, answered, inkAfter, START } from "../rounds";

const after = (...answers: Answer[]) => answers.reduce(answered, START);

describe("the answers to a proof", () => {
  it("gives as many proofs as the contract gives free ones, and prints no further one", () => {
    expect(after("reprint")).toEqual({
      round: FACTS.freeSampleRounds,
      over: false,
      approved: false,
    });
    expect(after("reprint", "reprint")).toEqual({ round: 2, over: true, approved: false });
    expect(after("reprint", "reprint", "reprint")).toEqual(after("reprint", "reprint"));
  });

  it("lets either proof be approved, also after asking for one too many", () => {
    expect(after("approve")).toEqual({ round: 1, over: false, approved: true });
    expect(after("reprint", "reprint", "approve")).toEqual({
      round: 2,
      over: false,
      approved: true,
    });
  });

  it("takes no other answer once it is approved, but starts anew", () => {
    expect(after("approve", "reprint")).toEqual(after("approve"));
    expect(after("reprint", "approve", "restart")).toEqual(START);
  });
});

describe("the ink of the second proof", () => {
  it("is another of the visitor's list for every ink, with the same light over the hills", () => {
    for (const ink of INKS) {
      expect(INKS).toContain(inkAfter(ink));
      expect(inkAfter(ink)).not.toBe(ink);
    }
    expect(inkAfter(inkAfter(INKS[0]!))).toBe(INKS[0]);
  });
});
