import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import { getDesign, withdrawDesign } from "../api";
import { allowedActions } from "../lifecycle";
import { designBackend, roundIn } from "./design-backend";

// FE-02 §A10 (SF-8): the customer takes back a design still waiting for Sale.
afterEach(() => vi.restoreAllMocks());

describe("withdrawing a design (POST /designs/{id}/withdrawal)", () => {
  it("only a design with Sale offers it; withdrawn, it is a draft again", async () => {
    const { store } = await designBackend();
    const { designIds } = await roundIn(store, ["Ly A", "Ly B"]);
    const waiting = await getDesign(designIds[0]!);
    expect(waiting.status).toBe("SALES_REVIEW");
    expect(allowedActions(waiting)).toEqual(["withdraw"]);

    const back = await withdrawDesign(waiting.id, waiting.version);
    expect(back.status).toBe("DRAFT");
    expect(back.version).toBe(waiting.version + 1);
    expect(allowedActions(back)).toContain("edit");
  });

  it("once Sale decided (or it is back already): 409 DESIGN_NOT_IN_SALES_REVIEW", async () => {
    const { store } = await designBackend();
    const { designIds } = await roundIn(store, ["Ly A", "Ly B"]);
    const waiting = await getDesign(designIds[0]!);
    await withdrawDesign(waiting.id, waiting.version);
    const again = await withdrawDesign(waiting.id, waiting.version + 1).catch((e: unknown) => e);
    expect(again).toBeInstanceOf(ApiError);
    expect(again).toMatchObject({ code: "DESIGN_NOT_IN_SALES_REVIEW" });
  });
});
