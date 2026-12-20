import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registerMockRoute } from "@/lib/api/mock-adapter";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import type { StudioServices } from "../components/studio/studio-context";
import { addElement, emptyDocument } from "../engine";
import { cup12oz, textEl } from "../engine/__tests__/fixtures";
import { designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

// "Kiểm tra với máy chủ" (SF-6): the server checks the stored document, so what the customer sees is saved first - an
// edit made a moment before the click is in what the server reads.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  signIn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

type StoredRecord = { document: { surfaces: Record<string, { elements: { id: string }[] }> } };

describe("Kiểm tra với máy chủ", () => {
  it("an edit made just before the click is saved first: the server reads it", async () => {
    const user = userEvent.setup();
    const { store } = await designBackend();
    const designId = await draftIn(store, STUDIO_PRODUCTS.cup, emptyDocument(cup12oz), "Ly thử");
    const seen: { stored?: string[] } = {};
    registerMockRoute("POST", "/designs/:id/preflight", async () => {
      const result = await store.getDocument(designId);
      const record = (result.data as { data: StoredRecord }).data;
      seen.stored = record.document.surfaces.BODY?.elements.map((el) => el.id) ?? [];
      return {
        status: 200,
        data: {
          success: true,
          data: {
            passed: true,
            countedColours: 1,
            colourLimit: 3,
            plates: 1,
            reviewFlags: 0,
            issues: [],
          },
        },
        headers: {},
      };
    });
    const services: { current?: StudioServices } = {};
    renderWithProviders(
      <DesignStudio
        designId={designId}
        fonts={TEST_FONTS}
        onServices={(s) => {
          services.current = s;
        }}
      />,
    );
    await screen.findByRole("group", { name: /^Khung vẽ/ }, { timeout: 4000 });
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));

    // Added, then checked at once - well inside the autosave's 1.5 s wait.
    act(() =>
      services.current!.editor.apply((doc) =>
        addElement(
          doc,
          "BODY",
          textEl("logo-text", { placement: { u: 120, v: 40, rotationDeg: 0, scale: 1 } }),
        ),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Kiểm tra với máy chủ" }));

    expect(await screen.findByText("Máy chủ: đạt")).toBeInTheDocument();
    expect(seen.stored).toEqual(["logo-text"]);
  });
});
