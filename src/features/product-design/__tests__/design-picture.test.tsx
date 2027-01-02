import { QueryClient } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { goodsLook } from "@/components/storefront/desk/goods";
import { clearSignedInStorage, SIGNED_IN_CACHE } from "@/lib/auth/signed-in-storage";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { renderDesign3D } from "../components/design-3d-render";
import { DesignPicture, DraftPictures } from "../components/design-picture";
import { browserFiles, pictureOf } from "./browser-files";
import { cupWithText, designBackend, draftIn, STUDIO_PRODUCTS } from "./design-backend";
import { design, TEST_FONTS } from "./fixtures";
import { everythingSeen } from "./seen";

import type { DrawDesign } from "../draft-pictures";
import type { Design } from "../types";

// A design has no picture file before it is sent for review: until then it stands by what is drawn on it, drawn in this
// browser and kept there.

const NAME = "Ly khai trương";
const BARE = goodsLook("CUP-PAPER-12OZ-WHT", "Ly giấy 2 lớp 12oz").picture;

let files: ReturnType<typeof browserFiles>;
let backend: Awaited<ReturnType<typeof designBackend>>;

beforeEach(async () => {
  everythingSeen();
  files = browserFiles();
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  signOut();
});

/** Draws a picture that says which drawing it is: "drawing 1", "drawing 2"… */
function pen(whole = true) {
  let count = 0;
  return vi.fn<DrawDesign>(async () => {
    count += 1;
    return { picture: pictureOf(`drawing ${count}`), whole };
  });
}

const draft = (id: string, version = 1, over: Record<string, unknown> = {}) =>
  design({ id, version, ...over });

const picture = (shown: Design, name = NAME) => (
  <DesignPicture design={shown} alt={name} sizes="10rem" />
);

const show = (draw: DrawDesign, ...shown: Design[]) =>
  renderWithProviders(
    <DraftPictures draw={draw}>
      {shown.map((one, index) => (
        <span key={one.id}>{picture(one, index > 0 ? `${NAME} ${index + 1}` : NAME)}</span>
      ))}
    </DraftPictures>,
  );

const srcOf = async (name = NAME) =>
  decodeURIComponent(
    (await screen.findByRole("img", { name }, { timeout: 4000 })).getAttribute("src") ?? "",
  );
const drawingOf = async (name = NAME) => files.textAt(await srcOf(name));
/** What the browser keeps, by address. */
const kept = () => files.caches.get(SIGNED_IN_CACHE) ?? new Map<string, Response>();

describe("the picture of a design that was never sent for review", () => {
  it("is what is drawn on it", async () => {
    const draw = pen();
    const id = await cupWithText(backend.store);
    show(draw, draft(id));
    expect(screen.queryByRole("img")).not.toBeInTheDocument(); // no bare cup first, that turns into a printed one
    expect(await drawingOf()).toBe("drawing 1");
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0]?.[1]).toBe(id);
  });

  it("writes nothing to the server, and leaves the studio to read the saved layout itself", async () => {
    const id = await cupWithText(backend.store);
    const { client } = show(pen(), draft(id));
    await drawingOf();
    for (const write of [backend.post, backend.put, backend.patch, backend.delete])
      expect(write).not.toHaveBeenCalled();
    expect(client.getQueriesData({ queryKey: ["designs"] })).toEqual([]);
  });

  it("is drawn once: the next visit shows the one the browser kept", async () => {
    const draw = pen();
    const id = await cupWithText(backend.store);
    const first = show(draw, draft(id));
    await drawingOf();
    await waitFor(() => expect(kept().size).toBe(1));
    first.unmount();

    show(draw, draft(id));
    expect(await drawingOf()).toBe("drawing 1");
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it("stays while what was saved since is drawn, then gives way to it", async () => {
    const id = await cupWithText(backend.store);
    const first = show(pen(), draft(id));
    await drawingOf();
    await waitFor(() => expect(kept().size).toBe(1));
    first.unmount();

    let finish = () => {};
    const slow = vi.fn<DrawDesign>(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ picture: pictureOf("the later one"), whole: true });
        }),
    );
    show(slow, draft(id, 2));
    expect(await drawingOf()).toBe("drawing 1");
    const before = await srcOf();
    await waitFor(() => expect(slow).toHaveBeenCalledTimes(1), { timeout: 3000 });
    finish();
    await waitFor(async () => expect(await drawingOf()).toBe("the later one"));
    expect(files.addresses.has(before)).toBe(false); // the one before is let go
  });

  it("is drawn again on the next visit when an image or a font of it did not come", async () => {
    const id = await cupWithText(backend.store);
    const holed = show(pen(false), draft(id));
    expect(await drawingOf()).toBe("drawing 1"); // better than the bare product
    holed.unmount();
    expect(kept().size).toBe(0);

    show(
      vi.fn<DrawDesign>().mockResolvedValue({ picture: pictureOf("whole"), whole: true }),
      draft(id),
    );
    expect(await drawingOf()).toBe("whole");
    await waitFor(() => expect(kept().size).toBe(1));
  });

  it("is the bare product where nobody has drawn on the design yet, and nothing is drawn for that", async () => {
    const draw = pen();
    const id = await draftIn(backend.store, STUDIO_PRODUCTS.cup);
    show(draw, draft(id, 0));
    expect(await srcOf()).toContain(BARE);
    expect(draw).not.toHaveBeenCalled();
  });

  it("is the bare product where this browser cannot draw it", async () => {
    const id = await cupWithText(backend.store);
    show(vi.fn<DrawDesign>().mockRejectedValue(new Error("no WebGL")), draft(id));
    expect(await srcOf()).toContain(BARE);
  });

  it("waits until it comes near the window", async () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const draw = pen();
    show(draw, draft(await cupWithText(backend.store)));
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(draw).not.toHaveBeenCalled();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("is drawn beside one other at most: each takes a drawing surface of the graphics card", async () => {
    let now = 0;
    let most = 0;
    const busy: DrawDesign = async () => {
      now += 1;
      most = Math.max(most, now);
      await new Promise((resolve) => setTimeout(resolve, 60));
      now -= 1;
      return { picture: pictureOf("done"), whole: true };
    };
    const drafts = await Promise.all([1, 2, 3, 4].map(() => cupWithText(backend.store)));
    show(busy, ...drafts.map((id) => draft(id)));
    for (const name of [NAME, `${NAME} 2`, `${NAME} 3`, `${NAME} 4`])
      expect(await drawingOf(name)).toBe("done");
    expect(most).toBe(2);
  });

  it("is shown where nothing can be drawn too, once this browser has drawn it", async () => {
    const id = await cupWithText(backend.store);
    const drawn = show(pen(), draft(id));
    await drawingOf();
    await waitFor(() => expect(kept().size).toBe(1));
    drawn.unmount();

    renderWithProviders(picture(draft(id)));
    expect(await drawingOf()).toBe("drawing 1");
  });

  it("goes from the browser when the customer signs out", async () => {
    const id = await cupWithText(backend.store);
    show(pen(), draft(id));
    await drawingOf();
    await waitFor(() => expect(kept().size).toBe(1));
    clearSignedInStorage();
    expect(files.caches.size).toBe(0);
  });

  it("pushes out the oldest once the browser keeps more than a customer can have drafts", async () => {
    const old = Array.from({ length: 60 }, (_, n) => `/draft-pictures/old-${n}`);
    files.caches.set(
      SIGNED_IN_CACHE,
      new Map(old.map((address) => [address, new Response("old")])),
    );
    const id = await cupWithText(backend.store);
    show(pen(), draft(id));
    await drawingOf();
    await waitFor(() =>
      expect([...kept().keys()]).toEqual([...old.slice(1), `/draft-pictures/${id}`]),
    );
  });
});

it("has no picture to give without WebGL: the flat print of a cup is not a cup", async () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const id = await cupWithText(backend.store);
  await expect(renderDesign3D(new QueryClient(), id, TEST_FONTS)).rejects.toThrow("WebGL");
  expect(backend.get).not.toHaveBeenCalled();
});

const SENT = { previewUrl: "/sent.webp" };

it.each(["SALES_REVIEW", "PENDING_REVIEW", "APPROVED"])(
  "shows a design that was sent by its own picture, and draws nothing: %s",
  async (status) => {
    const draw = pen();
    show(draw, draft("7c1f0a00-0000-4000-8000-000000000009", 1, { ...SENT, status }));
    expect(await srcOf()).toContain("/sent.webp");
    expect(draw).not.toHaveBeenCalled();
  },
);

// Returned or withdrawn, it is a draft again and may be changed: the file is of what was sent, not of what is saved.
describe("the picture of a design that came back to its customer", () => {
  it("is the one sent while what is saved now is drawn, then gives way to it", async () => {
    const id = await cupWithText(backend.store);
    let finish = () => {};
    const slow = vi.fn<DrawDesign>(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ picture: pictureOf("the later one"), whole: true });
        }),
    );
    show(slow, draft(id, 2, SENT));
    expect(await srcOf()).toContain("/sent.webp");
    await waitFor(() => expect(slow).toHaveBeenCalledTimes(1), { timeout: 3000 });
    finish();
    await waitFor(async () => expect(await drawingOf()).toBe("the later one"));
  });

  it("is drawn once per save, and never the older one sent on the next visit", async () => {
    const draw = pen();
    const id = await cupWithText(backend.store);
    const first = show(draw, draft(id, 2, SENT));
    await waitFor(async () => expect(await drawingOf()).toBe("drawing 1"));
    await waitFor(() => expect(kept().size).toBe(1));
    first.unmount();

    show(draw, draft(id, 2, SENT));
    expect(await drawingOf()).toBe("drawing 1"); // the first picture that is there
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it("is the one sent, not a drawing kept from before it was sent", async () => {
    const id = await cupWithText(backend.store);
    const before = show(pen(), draft(id, 1));
    await drawingOf();
    await waitFor(() => expect(kept().size).toBe(1));
    before.unmount();

    renderWithProviders(picture(draft(id, 4, SENT)));
    expect(await srcOf()).toContain("/sent.webp");
  });

  it("is the one sent where this browser cannot draw it", async () => {
    const draw = vi.fn<DrawDesign>().mockRejectedValue(new Error("no WebGL"));
    show(draw, draft(await cupWithText(backend.store), 2, SENT));
    await waitFor(() => expect(draw).toHaveBeenCalled(), { timeout: 3000 });
    expect(await srcOf()).toContain("/sent.webp");
  });
});
