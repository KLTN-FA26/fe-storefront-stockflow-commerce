import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatPictures } from "@/components/storefront/chat-pictures";
import { browserFiles } from "@/features/product-design/__tests__/browser-files";
import { projectQuery } from "@/features/product-design/project-queries";
import { SIGNED_IN_CACHE } from "@/lib/auth/signed-in-storage";

import { ProjectGoods } from "../components/project-goods";

import type { DesignProject } from "@/features/product-design/types";

// The page brings the design feature's drawings to the chat: a project is shown by one of its own.

beforeEach(() => {
  vi.spyOn(api, "get").mockReturnValue(new Promise(() => undefined));
});
afterEach(() => vi.restoreAllMocks());

const drawn = (name: string, title: string, status: string, previewUrl: string | null) => ({
  id: name,
  name,
  status,
  previewUrl,
  product: { title },
  variant: { sku: name, label: title },
});

/** The picture a project of this name and these designs stands by. */
function pictureOf(name: string, designs: ReturnType<typeof drawn>[]) {
  const { client, unmount } = renderWithProviders(
    <ChatPictures>
      <ProjectGoods projectId="p-1">
        {(goods) => (
          <p data-testid="picture">
            {goods ? (goods[0] ? `${goods[0].src} ${goods[0].said[1]}` : "reading") : "no design"}
          </p>
        )}
      </ProjectGoods>
    </ChatPictures>,
  );
  const shown = () => screen.getByTestId("picture").textContent;
  const before = shown();
  act(() => {
    client.setQueryData(projectQuery("p-1").queryKey, {
      id: "p-1",
      name,
      designs,
    } as unknown as DesignProject);
  });
  return { before, shown, unmount };
}

it("waits for the drawings, then shows the one its own page shows first", async () => {
  const { before, shown } = pictureOf("Tết 2027", [
    drawn("Ly bản nháp", "Ly giấy trắng", "DRAFT", "/draft.webp"),
    drawn("Ly đã duyệt", "Ly giấy trắng", "APPROVED", "/approved.webp"),
  ]);
  expect(before).toBe("reading");
  await vi.waitFor(() => expect(shown()).toBe("/approved.webp Ly giấy trắng"));
});

it("shows the goods its name speaks of, where it holds several kinds", async () => {
  const { shown } = pictureOf("Túi Trung thu", [
    drawn("Ly đỏ", "Ly giấy trắng", "APPROVED", "/cup.webp"),
    drawn("Túi đỏ", "Túi giấy kraft nâu", "DRAFT", "/bag.webp"),
  ]);
  await vi.waitFor(() => expect(shown()).toBe("/bag.webp Túi giấy kraft nâu"));
});

it("shows a draft by the picture this browser drew of it for the project's page", async () => {
  const { caches, addresses } = browserFiles();
  caches.set(SIGNED_IN_CACHE, new Map([["/draft-pictures/Ly", new Response("the drawing")]]));
  const { shown } = pictureOf("Ly mới", [drawn("Ly", "Ly giấy trắng", "DRAFT", null)]);
  await vi.waitFor(() => expect(shown()).toBe("blob:page/1 Ly giấy trắng"));
  expect(addresses.size).toBe(1);
  vi.unstubAllGlobals();
});

it("shows a returned draft as it is saved now, not by the file it was sent with", async () => {
  const { caches } = browserFiles();
  const drawing = new Response("the drawing", { headers: { "x-design-version": "5" } });
  caches.set(SIGNED_IN_CACHE, new Map([["/draft-pictures/Ly", drawing]]));
  const returned = { ...drawn("Ly", "Ly giấy trắng", "DRAFT", "/sent.webp"), version: 5 };
  const { shown } = pictureOf("Ly mới", [returned]);
  await vi.waitFor(() => expect(shown()).toBe("blob:page/1 Ly giấy trắng"));
  vi.unstubAllGlobals();
});

it("shows the bare product of a design not drawn yet, and says where nothing is designed", async () => {
  const bare = pictureOf("Ly mới", [drawn("Ly", "Ly giấy trắng", "DRAFT", null)]);
  await vi.waitFor(() => expect(bare.shown()).toBe("null Ly giấy trắng"));
  bare.unmount();
  const empty = pictureOf("Ly mới", []);
  await vi.waitFor(() => expect(empty.shown()).toBe("no design"));
});
