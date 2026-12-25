import { QueryClient } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { STORE_ROUTES } from "@/constants";
import type { DesignMockStore } from "@/lib/api/mock-fixtures/design-store";
import { settle } from "@/test/fake-backend";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { loadDesignSession } from "../components/studio/load-design-session";
import type { StudioServices } from "../components/studio/studio-context";
import { SubmitSetDialogRun } from "../components/studio/submit-set-dialog-run";
import { unsavedDraftKey } from "../components/studio/unsaved-draft";
import { addToLibrary, emptyDocument, setBackground } from "../engine";
import { bagM, textEl } from "../engine/__tests__/fixtures";
import type { Design } from "../types";
import { designBackend, STUDIO_PRODUCTS, submitElsewhere } from "./design-backend";
import { TEST_FONTS } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/design/x",
}));

// The studio is rendered whole and autosave's real 1.5 s wait is waited out.
vi.setConfig({ testTimeout: 20_000 });
const SLOW = { timeout: 6000 };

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
  window.localStorage.clear();
  signOut();
});

const DOTS = {
  kind: "pattern",
  patternId: "dots",
  colors: ["#C9A27B", "#B58B63"],
  scale: 1,
  rotationDeg: 0,
};

/** A bag layout as it was stored before the library: dots on the front. */
const legacyBag = () => {
  const document = emptyDocument(bagM);
  return {
    ...document,
    schemaVersion: 2,
    print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] },
    surfaces: {
      ...document.surfaces,
      FRONT: { background: DOTS, elements: [textEl("t", { content: "Cà phê" })] },
    },
  };
};

async function legacyDraft(store: DesignMockStore, projectId?: string) {
  const created = settle(
    await store.create({
      ...STUDIO_PRODUCTS.bag,
      name: "Túi cũ",
      ...(projectId ? { projectId } : {}),
    }),
  );
  const { id } = created.data as { id: string };
  settle(await store.putDocument(id, { version: 0, document: legacyBag() }));
  return id;
}
const stored = async (store: DesignMockStore, id: string) =>
  settle(await store.getDocument(id)).data as { version: number; checksum: string };

async function openStudio(designId: string) {
  const seen: { current?: StudioServices } = {};
  const view = renderWithProviders(
    <DesignStudio
      designId={designId}
      fonts={TEST_FONTS}
      onServices={(services) => {
        seen.current = services;
      }}
    />,
  );
  await waitFor(() => expect(seen.current).toBeDefined(), SLOW);
  return { ...view, services: () => seen.current! };
}
const notice = () => screen.queryByRole("status", { name: "Họa tiết đã ngừng" });
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 2200)));

describe("a draft stored with a removed pattern", () => {
  it("opens without it, says so, and is saved once without an edit; the next visit says nothing", async () => {
    const { store, put } = await designBackend();
    const id = await legacyDraft(store);
    const first = await openStudio(id);

    expect(notice()).toHaveTextContent(
      "Họa tiết nền cũ đã ngừng dùng. Mặt trước đang để không nền, bạn chọn họa tiết mới nhé.",
    );
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), SLOW);
    expect(await screen.findByRole("button", { name: "Đã lưu" }, SLOW)).toBeInTheDocument();
    expect(JSON.stringify(await stored(store, id))).not.toContain("patternId");
    expect(notice()).toBeInTheDocument(); // still true, and still to be read
    act(() =>
      first
        .services()
        .editor.apply((doc) => setBackground(doc, "FRONT", { kind: "color", color: "#112233" })),
    );
    expect(notice()).not.toBeInTheDocument();
    first.unmount();
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2), SLOW);

    await openStudio(id);
    expect(notice()).not.toBeInTheDocument();
    await quiet();
    expect(put).toHaveBeenCalledTimes(2);
  });

  it("is not saved while it waits for its review, whose files stay as they are", async () => {
    const { store, put } = await designBackend();
    const id = await legacyDraft(store);
    await submitElsewhere(store, id);
    await openStudio(id);
    expect(notice()).toHaveTextContent(
      "Mặt trước đang để không nền. Bộ file đã gửi duyệt vẫn giữ nguyên.",
    );
    await quiet();
    expect(put).not.toHaveBeenCalled();
  });

  it("says that the approved files stay as they are", async () => {
    const { store, put } = await designBackend();
    const id = await legacyDraft(store);
    const real = store.get.bind(store);
    vi.spyOn(store, "get").mockImplementation(async (designId) => {
      const result = await real(designId);
      const { data } = settle(result) as { data: Design };
      const approved = { ...data, status: "APPROVED", approvedAt: "2026-12-20T03:00:00Z" };
      return { ...result, data: { success: true, data: approved } };
    });
    await openStudio(id);
    expect(notice()).toHaveTextContent("Bộ file đã duyệt vẫn giữ nguyên.");
    await quiet();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ["Khôi phục bản chưa lưu", "Bản dở"],
    ["Bỏ qua", "Cà phê"],
  ])("offers the edits kept in this browser first: %s", async (choice, text) => {
    const { store, put } = await designBackend();
    const id = await legacyDraft(store);
    const { version, checksum } = await stored(store, id);
    const document = legacyBag();
    document.surfaces.FRONT.elements = [textEl("t", { content: "Bản dở" })];
    window.localStorage.setItem(
      unsavedDraftKey(id),
      JSON.stringify({
        baseVersion: version,
        baseChecksum: checksum,
        savedAt: Date.now(),
        document,
      }),
    );
    await openStudio(id);
    const offer = await screen.findByRole("dialog", { name: "Có thay đổi chưa được lưu" });
    await quiet();
    expect(put).not.toHaveBeenCalled(); // the kept edits still stand on the stored document

    await userEvent.click(within(offer).getByRole("button", { name: choice }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), SLOW);
    await screen.findByRole("button", { name: "Đã lưu" }, SLOW);
    const saved = JSON.stringify(await stored(store, id));
    expect(saved).toContain(text);
    expect(saved).not.toContain("patternId");
  });

  it("stops the submission until the customer has looked at it, with a link to the studio", async () => {
    const { store, post } = await designBackend();
    const project = settle(await store.createProject({ name: "Quán Hoa" })).data as { id: string };
    const id = await legacyDraft(store, project.id);
    const design = settle(await store.get(id)).data as Design;
    renderWithProviders(
      <SubmitSetDialogRun
        projectId={project.id}
        designs={[design]}
        fonts={TEST_FONTS}
        onClose={vi.fn()}
      />,
    );
    const row = await screen.findByRole("listitem", { name: "Túi cũ" }, SLOW);
    expect(
      await within(row).findByText(
        "Thiết kế này dùng họa tiết đã ngừng. Hãy mở thiết kế, xem lại rồi gửi.",
        undefined,
        SLOW,
      ),
    ).toBeInTheDocument();
    expect(within(row).getByRole("link")).toHaveAttribute("href", STORE_ROUTES.design.detail(id));
    expect(post.mock.calls.filter(([url]) => /artifacts|review-rounds/.test(url))).toEqual([]);
  });

  it("still loads for the 3D preview", async () => {
    const { store } = await designBackend();
    const session = await loadDesignSession(
      new QueryClient(),
      await legacyDraft(store),
      TEST_FONTS,
    );
    expect(session.record.droppedPatterns).toEqual(["FRONT"]);
    expect(session.editor.store.getState().document.surfaces.FRONT?.elements).toHaveLength(1);
    session.release();
  });
});

describe("the edits kept in this browser", () => {
  it("hold only the library drawings in use, however many were tried", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { store } = await designBackend();
    const created = settle(await store.create({ ...STUDIO_PRODUCTS.bag, name: "Túi mới" }));
    const { id } = created.data as { id: string };
    const { services } = await openStudio(id);
    const keyOf = (i: number) => i.toString(16).padStart(64, "0");
    for (let i = 0; i < 30; i++) {
      act(() =>
        services().editor.apply((doc) =>
          setBackground(
            addToLibrary(doc, keyOf(i), {
              name: `Mẫu ${i}`,
              width: 1000,
              height: 1000,
              shapes: [{ slot: 0, rule: "nonzero", d: "M 0 0 L 500 0 L 500 500 Z" }],
            }),
            "FRONT",
            {
              kind: "pattern",
              drawing: keyOf(i),
              colors: ["#1F4D3A"],
              scale: 40,
              rotationDeg: 0,
            },
          ),
        ),
      );
    }
    await waitFor(() => {
      const kept = JSON.parse(window.localStorage.getItem(unsavedDraftKey(id)) ?? "{}");
      expect(Object.keys(kept.document?.library ?? {})).toEqual([keyOf(29)]);
    }, SLOW);
    // The editor keeps them all: an undo brings the pattern before back.
    expect(Object.keys(services().editor.store.getState().document.library ?? {})).toHaveLength(30);
  });
});
