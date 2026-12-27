import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { clearSignedInStorage } from "@/lib/auth/signed-in-storage";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignStudio } from "../components/studio/design-studio";
import { recogniseSample } from "../components/studio/sample-recognition";
import { createSamplesStore } from "../components/studio/samples-store";
import type { StudioServices } from "../components/studio/studio-context";
import {
  addElement,
  emptyDocument,
  updateElement,
  type DesignDocument,
  type DesignElement,
  type TextElement,
} from "../engine";
import { cup12oz, pngBytes, textEl } from "../engine/__tests__/fixtures";
import { documentForSave } from "../engine/document/library";
import type { PrintOption } from "../print-option-schema";
import { printConfigKeys } from "../queries";
import { readArts } from "../samples/art";
import { layOut } from "../samples/layout";
import { LINE_LAYER, LOGO_LAYER, NAME_LAYER } from "../samples/pieces";
import { designBackend, draftIn, STUDIO_PRODUCTS, type StudioProduct } from "./design-backend";
import { TEST_FONTS } from "./fixtures";
import { SAMPLES } from "./samples-harness";
import { everythingSeen } from "./seen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
// The drawings come over the network, which one test takes away.
vi.mock(import("../samples/art"), async (original) => {
  const real = await original();
  return { ...real, readArts: vi.fn(real.readArts) };
});
// One test has a sample that cannot be laid any more.
vi.mock(import("../samples/layout"), async (original) => {
  const real = await original();
  return { ...real, layOut: vi.fn(real.layOut) };
});

// Each test renders the whole studio and drives it with userEvent: over 5 s in a loaded full run.
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  signIn();
  window.localStorage.clear();
  // jsdom has no canvas: `getContext` logs "not implemented" before answering null.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 404 })),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  // `restoreAllMocks` leaves what a mock of a module was told to do.
  vi.mocked(readArts).mockReset();
  vi.mocked(layOut).mockReset();
  vi.unstubAllGlobals();
  signOut();
});

const cupWith = (elements: DesignElement[]): DesignDocument => ({
  ...emptyDocument(cup12oz),
  surfaces: { BODY: { background: { kind: "none" }, elements } },
});

/**
 * The studio on `product` that is designed as `design` and can be printed in the ways of `printOptions`, with the
 * samples open.
 */
async function openSamples(
  design: DesignDocument | DesignElement[] = [],
  printOptions: readonly PrintOption[] = MOCK_PRINT_OPTIONS,
  product: StudioProduct = STUDIO_PRODUCTS.cup,
) {
  const user = userEvent.setup();
  const { store, post } = await designBackend({
    printConfigFor: (slug, sku) => {
      const config = printConfigFor(slug, sku);
      return config && { ...config, printOptions };
    },
  });
  const drawn = Array.isArray(design) ? cupWith(design) : documentForSave(design);
  const isBlank = Array.isArray(design) && design.length === 0;
  const designId = await draftIn(store, product, isBlank ? undefined : drawn, "Ly thử");
  const seen: { current?: StudioServices } = {};
  const { unmount, client } = renderWithProviders(
    <DesignStudio
      designId={designId}
      fonts={TEST_FONTS}
      onServices={(services) => {
        seen.current = services;
      }}
    />,
  );
  await screen.findByRole("group", { name: /^Khung vẽ/ }, { timeout: 4000 });
  await user.click(screen.getByRole("button", { name: "Mẫu (M)" }));
  await screen.findByRole("list", { name: "Các mẫu" });
  const services = seen.current!;
  const { editor } = services;
  const document = () => editor.store.getState().document;
  return { user, editor, services, document, unmount, client, post };
}

const tile = (name: string) => screen.getByRole("button", { name });
const nameField = () => screen.getByRole("textbox", { name: "Tên quán" });
const lineField = () => screen.getByRole("textbox", { name: "Dòng nhỏ" });
async function lay(user: UserEvent, name: string) {
  await user.click(tile(name));
  await waitFor(() => expect(tile(name)).toHaveAttribute("aria-pressed", "true"));
}

const elementsOf = (doc: DesignDocument) => doc.surfaces.BODY?.elements ?? [];
const namesOn = (doc: DesignDocument) =>
  elementsOf(doc).filter((el): el is TextElement => el.type === "text" && el.name === NAME_LAYER);
/** What the design calls the shop, on one line and whatever the letters. */
const nameOn = (doc: DesignDocument) =>
  namesOn(doc)[0]?.content.replace(/\s+/g, " ").toLocaleLowerCase("vi");

describe("laying a sample", () => {
  it("puts it on an empty design with the name typed before, and says so", async () => {
    const { user, document } = await openSamples();
    await user.type(nameField(), "Phin & Mây");
    expect(elementsOf(document())).toEqual([]);
    await lay(user, "Đồng hoa");
    expect(nameOn(document())).toBe("phin & mây");
    expect(screen.getByText("Đã đặt mẫu Đồng hoa lên sản phẩm")).toBeInTheDocument();
  });

  it("goes from one sample to the next without asking, and back again", async () => {
    const { user, editor, document } = await openSamples();
    await lay(user, "Đồng hoa");
    const first = document().surfaces;
    await lay(user, "Chỉ tên quán");
    expect(document().surfaces).not.toEqual(first);
    act(() => editor.undo());
    expect(document().surfaces).toEqual(first);
    await waitFor(() => expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "true"));
    await lay(user, "Vòng lá");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before it takes away what the customer has drawn", async () => {
    const { user, document } = await openSamples([textEl("own", { content: "Của tôi" })]);
    await user.click(tile("Đồng hoa"));
    const dialog = await screen.findByRole("dialog", { name: "Thay bản vẽ bằng mẫu này?" });
    await user.click(within(dialog).getByRole("button", { name: "Giữ bản vẽ" }));
    expect(elementsOf(document()).map(({ id }) => id)).toEqual(["own"]);

    await user.click(tile("Đồng hoa"));
    await user.click(await screen.findByRole("button", { name: "Thay bằng mẫu" }));
    await waitFor(() => expect(namesOn(document()).length).toBeGreaterThan(0));
    expect(elementsOf(document()).some(({ id }) => id === "own")).toBe(false);
  });

  it("asks too when something was drawn while the sample was on its way", async () => {
    const { user, editor, document } = await openSamples();
    let arrive = () => {};
    const here = new Promise<void>((resolve) => (arrive = resolve));
    const { readArts: read } =
      await vi.importActual<typeof import("../samples/art")>("../samples/art");
    vi.mocked(readArts).mockImplementationOnce(async (ids) => {
      await here;
      return read(ids);
    });
    await user.click(tile("Đồng hoa"));
    act(() => editor.apply((doc) => addElement(doc, "BODY", textEl("own"))));
    arrive();
    const dialog = await screen.findByRole("dialog", { name: "Thay bản vẽ bằng mẫu này?" });
    expect(elementsOf(document()).map(({ id }) => id)).toEqual(["own"]);
    await user.click(within(dialog).getByRole("button", { name: "Thay bằng mẫu" }));
    await waitFor(() => expect(namesOn(document()).length).toBeGreaterThan(0));
  });

  it("asks too once a sample was changed by hand", async () => {
    const { user, editor, document } = await openSamples();
    await lay(user, "Đồng hoa");
    const [name] = namesOn(document());
    act(() => editor.apply((doc) => updateElement(doc, "BODY", name!.id, { color: "#123456" })));
    await waitFor(() => expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "false"));
    await user.click(tile("Vòng lá"));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    // The design waits behind the question.
    await user.keyboard("{Control>}z{/Control}");
    expect(namesOn(document())[0]).toMatchObject({ color: "#123456" });
  });

  it("is taken back with the keys right after the press, not while the customer types", async () => {
    const { user, document } = await openSamples();
    await lay(user, "Đồng hoa");
    await user.keyboard("{Control>}z{/Control}");
    expect(elementsOf(document())).toEqual([]);
    await user.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(nameOn(document())).toBe("tên quán");
    await user.click(screen.getByRole("radio", { name: "1 màu" }));
    expect(document().oneInk).toBeDefined();
    await user.keyboard("{Control>}z{/Control}");
    expect(document().oneInk).toBeUndefined();
    await user.type(nameField(), "Phin");
    await user.keyboard("{Control>}z{/Control}");
    expect(nameOn(document())).toBe("phin");
  });
});

describe("a sample that cannot be laid as it was", () => {
  it("stays off the design while its drawings cannot be fetched, and says why", async () => {
    const { user, document } = await openSamples();
    vi.mocked(readArts).mockRejectedValueOnce(new Error("offline"));
    await user.click(tile("Đồng hoa"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Chưa tải được mẫu này. Hãy kiểm tra mạng rồi bấm lại.",
    );
    expect(elementsOf(document())).toEqual([]);
    await lay(user, "Đồng hoa");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("is laid anew when the product is to be printed another way", async () => {
    const oneSide: PrintOption = { ...MOCK_PRINT_OPTIONS[0]!, frameWidthMm: 60 };
    const allRound: PrintOption = {
      ...oneSide,
      methodCode: "OFFSET",
      methodName: "In offset",
      printLayout: "FULL_WRAP",
      frameWidthMm: null,
    };
    const { user, document } = await openSamples([], [oneSide, allRound]);
    await user.type(nameField(), "Phin");
    await lay(user, "Đồng hoa");
    expect(namesOn(document())).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "In lụa · Một mặt" }));
    await user.click(await screen.findByRole("radio", { name: /^In offset/ }));
    await user.click(screen.getByRole("button", { name: "Đổi" }));
    // One side says the name once, all round the cup it is seen from every side.
    await waitFor(() => expect(namesOn(document()).length).toBeGreaterThan(1));
    expect(nameOn(document())).toBe("phin");
    expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("a sample on a clear cup, where one ink leaves no white for a label", () => {
  const openClearCup = () =>
    openSamples(
      [],
      [{ ...MOCK_PRINT_OPTIONS[0]!, printLayout: "FULL_WRAP" }],
      STUDIO_PRODUCTS.clearCup,
    );
  const groundOn = (doc: DesignDocument) => doc.surfaces.BODY?.background.kind;
  const hiddenOn = (doc: DesignDocument) => elementsOf(doc).filter(({ hidden }) => hidden);

  it("stands in a frame there, and on its label again in many colours", async () => {
    const { user, editor, document } = await openClearCup();
    await user.type(nameField(), "Phin");
    await lay(user, "Cắt giấy");
    const inColours = document().surfaces;
    expect(groundOn(document())).toBe("pattern");
    expect(tile("Sóng biển")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "1 màu" }));
    expect(groundOn(document())).toBe("none");
    expect(hiddenOn(document())).toEqual([]);
    expect(nameOn(document())).toBe("phin");
    expect(tile("Cắt giấy")).toHaveAttribute("aria-pressed", "true");
    // Words on a label and no frame that could stand for it.
    expect(screen.queryByRole("button", { name: "Sóng biển" })).not.toBeInTheDocument();

    act(() => editor.undo());
    expect(document().surfaces).toEqual(inColours);
    act(() => editor.redo());
    expect(groundOn(document())).toBe("none");
    await user.click(screen.getByRole("radio", { name: "Nhiều màu" }));
    expect(groundOn(document())).toBe("pattern");
    expect(nameOn(document())).toBe("phin");
    await waitFor(() => expect(tile("Cắt giấy")).toHaveAttribute("aria-pressed", "true"));
  });

  it("only puts the label away once it was changed by hand, and has it back in many colours", async () => {
    const { user, editor, document } = await openClearCup();
    await lay(user, "Cắt giấy");
    const [name] = namesOn(document());
    act(() => editor.apply((doc) => updateElement(doc, "BODY", name!.id, { color: "#123456" })));
    const own = document().surfaces;
    await user.click(screen.getByRole("radio", { name: "1 màu" }));
    expect(groundOn(document())).toBe("none");
    expect(hiddenOn(document()).map(({ type }) => type)).toContain("shape");
    expect(namesOn(document())[0]).toMatchObject({ id: name!.id, hidden: false });
    await user.click(screen.getByRole("radio", { name: "Nhiều màu" }));
    expect(document().surfaces).toEqual(own);
  });
});

describe("a sample on a product that is read again", () => {
  it("is left alone while the product is printed as before", async () => {
    const { user, editor, document, client } = await openSamples();
    await lay(user, "Đồng hoa");
    const { document: before, revision } = editor.store.getState();
    const [key, config] = client.getQueriesData<object>({ queryKey: printConfigKeys.all })[0]!;
    // The link of its 3D file is signed anew each time, for one.
    await act(async () => client.setQueryData(key, { ...config }));
    await act(async () => new Promise((done) => setTimeout(done, 50)));
    expect(document()).toBe(before);
    expect(editor.store.getState().revision).toBe(revision);
  });

  it("still says what is typed where it cannot be laid for the new way of printing", async () => {
    const { user, document } = await openSamples();
    await user.type(nameField(), "Phin");
    await lay(user, "Đồng hoa");
    const { background } = document().surfaces.BODY!;
    vi.mocked(layOut).mockImplementation((doc) => doc);
    await user.type(nameField(), " Mây");
    expect(nameOn(document())).toBe("phin mây");
    expect(document().surfaces.BODY?.background).toEqual(background);
  });
});

describe("the thumbnails", () => {
  /** The canvases of the gallery that were drawn on. */
  const drawn = () => {
    const gallery = screen.getByRole("list", { name: "Các mẫu" });
    const { contexts } = vi.mocked(HTMLCanvasElement.prototype.getContext).mock;
    return new Set(contexts.filter((canvas) => gallery.contains(canvas as HTMLCanvasElement)));
  };

  it("are drawn as they come into sight, not before", async () => {
    const { unmount } = await openSamples();
    await new Promise((done) => setTimeout(done, 100));
    expect(drawn().size).toBe(0);
    unmount();
    everythingSeen();
    // jsdom lays nothing out: a canvas without a width has nothing to be drawn on.
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(110);
    await openSamples();
    await waitFor(() => expect(drawn().size).toBeGreaterThan(3));
  });
});

describe("the words of a sample", () => {
  it("follow every letter typed, and go back in one step", async () => {
    const { user, editor, document } = await openSamples();
    await lay(user, "Đồng hoa");
    expect(nameOn(document())).toBe("tên quán");
    await user.type(nameField(), "Phin");
    expect(nameOn(document())).toBe("phin");
    act(() => editor.undo());
    expect(nameOn(document())).toBe("tên quán");
    expect(nameField()).toHaveValue("");
  });

  it("only change what they say once the customer has moved them", async () => {
    const { user, editor, document } = await openSamples();
    await user.type(nameField(), "Phin");
    await lay(user, "Đồng hoa");
    const [name] = namesOn(document());
    const placement = { ...name!.placement, u: name!.placement.u + 5 };
    act(() => editor.apply((doc) => updateElement(doc, "BODY", name!.id, { placement })));
    await user.type(nameField(), " Mây");
    expect(namesOn(document())[0]).toMatchObject({ id: name!.id, placement });
    expect(nameOn(document())).toBe("phin mây");
  });

  it("end the same typed letter by letter as put in at once", async () => {
    const { user, editor, document } = await openSamples();
    await user.type(nameField(), "Phin & Mây");
    await user.type(lineField(), "từ 1998");
    await lay(user, "Đồng hoa");
    const [name] = namesOn(document());
    act(() => editor.apply((doc) => updateElement(doc, "BODY", name!.id, { color: "#123456" })));
    const said = () => elementsOf(document()).filter((el) => el.type === "text");

    await user.clear(nameField());
    await user.type(nameField(), "Tiệm trà nhà Sáu");
    await user.clear(lineField());
    expect(said().some((el) => el.name === LINE_LAYER)).toBe(false);
    await user.type(lineField(), "trà · bánh");
    const typed = said();
    act(() => {
      editor.undo();
      editor.undo();
    });
    expect(nameField()).toHaveValue("Phin & Mây");
    expect(lineField()).toHaveValue("từ 1998");
    await user.click(nameField());
    await user.tripleClick(nameField());
    await user.paste("Tiệm trà nhà Sáu");
    await user.tripleClick(lineField());
    await user.paste("trà · bánh");
    expect(said()).toEqual(typed);
  });

  it("are the ones typed on any of the places the name stands at, and go to the others", async () => {
    const { user, editor, document } = await openSamples();
    await user.type(nameField(), "Phin");
    await lay(user, "Đồng hoa");
    const other = namesOn(document()).at(-1)!;
    expect(namesOn(document()).length).toBeGreaterThan(1);
    const long = "Tiệm Cà Phê Và Bánh Ngọt Nhà Bà Ngoại Sáu Thơm!";
    act(() => editor.apply((doc) => updateElement(doc, "BODY", other.id, { content: long })));
    expect(nameField()).toHaveValue(long);
    act(() => editor.apply((doc) => updateElement(doc, "BODY", other.id, { content: "PHIN" })));
    expect(nameField()).toHaveValue("PHIN");
    await user.click(screen.getByRole("radio", { name: "Biển" }));
    for (const { content } of namesOn(document())) expect(content).toBe("PHIN");
  });

  it("go back with the step that put them on the design", async () => {
    const { user, editor } = await openSamples();
    await user.type(nameField(), "Phin");
    await lay(user, "Đồng hoa");
    await user.type(lineField(), "từ 1998");
    act(() => editor.undo());
    expect(lineField()).toHaveValue("");
    act(() => editor.redo());
    expect(lineField()).toHaveValue("từ 1998");
    // Back on the empty sheet, the name typed for the samples is still there.
    act(() => {
      editor.undo();
      editor.undo();
    });
    expect(nameField()).toHaveValue("Phin");
  });

  it("are read from the sheet when the customer types there", async () => {
    const { user, editor, document } = await openSamples();
    await lay(user, "Đồng hoa");
    const [name] = namesOn(document());
    act(() => editor.apply((doc) => updateElement(doc, "BODY", name!.id, { content: "Nhà Na" })));
    expect(nameField()).toHaveValue("Nhà Na");
    // The name is theirs, and not a change by hand that would be lost with the next sample.
    await lay(user, "Vòng lá");
    expect(nameOn(document())).toBe("nhà na");
  });

  it("are there again in the customer's next design, and gone when they sign out", async () => {
    const first = await openSamples();
    await first.user.type(nameField(), "Phin");
    await first.user.type(lineField(), "từ 1998");
    first.unmount();
    const second = await openSamples();
    expect(nameField()).toHaveValue("Phin");
    expect(lineField()).toHaveValue("từ 1998");
    second.unmount();
    clearSignedInStorage();
    await openSamples();
    expect(nameField()).toHaveValue("");
  });
});

describe("a design opened again", () => {
  const coloursOn = (doc: DesignDocument) =>
    new Set(elementsOf(doc).flatMap((el) => (el.type === "shape" ? el.colors : [])));

  it("is still the sample it was left as, in the colours it was left in", async () => {
    const first = await openSamples();
    await first.user.type(nameField(), "Phin");
    await first.user.click(screen.getByRole("radio", { name: "Biển" }));
    await lay(first.user, "Đồng hoa");
    const left = first.document();
    // The customer's next design is another shop's, in other colours.
    await first.user.click(screen.getByRole("radio", { name: "Đất nung" }));
    await first.user.type(nameField(), " Mây");
    await first.user.type(lineField(), "từ 1998");
    first.unmount();

    const { user, document } = await openSamples(left);
    expect(nameField()).toHaveValue("Phin");
    expect(lineField()).toHaveValue("");
    await waitFor(() => expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByRole("radio", { name: "Biển" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Đất nung" }));
    expect(coloursOn(document())).not.toEqual(coloursOn(left));
    await user.keyboard("{Control>}z{/Control}");
    expect(screen.getByRole("radio", { name: "Biển" })).toBeChecked();
  });

  it("is known in one ink too where it was laid in many colours", async () => {
    const allRound: PrintOption[] = [{ ...MOCK_PRINT_OPTIONS[0]!, printLayout: "FULL_WRAP" }];
    const first = await openSamples([], allRound, STUDIO_PRODUCTS.clearCup);
    await lay(first.user, "Sóng biển");
    await first.user.click(screen.getByRole("radio", { name: "1 màu" }));
    const left = first.document();
    first.unmount();

    const { user } = await openSamples(left, allRound, STUDIO_PRODUCTS.clearCup);
    await act(async () => new Promise((done) => setTimeout(done, 300)));
    await user.click(screen.getByRole("radio", { name: "Nhiều màu" }));
    await waitFor(() => expect(tile("Sóng biển")).toHaveAttribute("aria-pressed", "true"));
  });

  it("is known too when it could only be looked at before", async () => {
    const first = await openSamples();
    await lay(first.user, "Đồng hoa");
    const left = first.document();
    first.unmount();
    const { editor } = await openSamples();
    act(() => {
      editor.setReadOnly(true);
      editor.replaceDocument(left);
    });
    await act(async () => new Promise((done) => setTimeout(done, 300)));
    expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "false");
    act(() => editor.setReadOnly(false));
    await waitFor(() => expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "true"));
  });

  it("is the customer's own once something on it was changed by hand", async () => {
    const first = await openSamples();
    await lay(first.user, "Đồng hoa");
    const left = first.document();
    first.unmount();
    const { services, editor } = await openSamples(left);
    const known = createSamplesStore(left);
    await recogniseSample(services, known, SAMPLES);
    expect(known.getState().laid).toHaveLength(1);

    const [name] = namesOn(left);
    act(() => editor.apply((doc) => updateElement(doc, "BODY", name!.id, { color: "#123456" })));
    const unknown = createSamplesStore(left);
    await recogniseSample(services, unknown, SAMPLES);
    expect(unknown.getState().laid).toEqual([]);
  });
});

describe("a design loaded in the place of the one that is open", () => {
  it("is known as the sample it is, with what it says", async () => {
    const first = await openSamples();
    await first.user.type(nameField(), "Nhà Na");
    await lay(first.user, "Vòng lá");
    const newer = first.document();
    first.unmount();

    const { user, editor } = await openSamples();
    await user.clear(nameField());
    await user.type(nameField(), "Phin");
    await lay(user, "Đồng hoa");
    act(() => editor.replaceDocument(newer));
    expect(nameField()).toHaveValue("Nhà Na");
    await waitFor(() => expect(tile("Vòng lá")).toHaveAttribute("aria-pressed", "true"));
  });
});

describe("the logo of a sample", () => {
  const logosOn = (doc: DesignDocument) =>
    elementsOf(doc).filter((el) => el.type === "image" && el.name === LOGO_LAYER);

  it("is uploaded once and lies on the sample, until it is taken away", async () => {
    const { user, document } = await openSamples();
    await lay(user, "Đồng hoa");
    await user.click(screen.getByRole("button", { name: "Thêm logo" }));
    const file = new File([pngBytes(1200, 600)], "quan.png", { type: "image/png" });
    await user.upload(await screen.findByLabelText("Kéo thả hoặc chọn ảnh"), file);
    await waitFor(() => expect(logosOn(document()).length).toBeGreaterThan(0));
    expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Bỏ logo" }));
    expect(logosOn(document())).toEqual([]);
    expect(screen.getByRole("button", { name: "Thêm logo" })).toHaveFocus();
  });

  it("is the last one chosen, whichever file is stored first", async () => {
    const { user, document, post } = await openSamples();
    await lay(user, "Đồng hoa");
    const send = async (file: File) => {
      await user.click(screen.getByRole("button", { name: "Thêm logo" }));
      await user.upload(await screen.findByLabelText("Kéo thả hoặc chọn ảnh"), file);
    };
    const slow = new File([pngBytes(1200, 600)], "cu.png", { type: "image/png" });
    const bytes = await slow.arrayBuffer();
    let arrive = (_bytes: ArrayBuffer) => {};
    slow.arrayBuffer = () => new Promise((resolve) => (arrive = resolve));
    await send(slow);
    await user.keyboard("{Escape}");
    await send(new File([pngBytes(900, 900)], "moi.png", { type: "image/png" }));
    const widths = () =>
      new Set(logosOn(document()).map((el) => el.type === "image" && el.naturalWidthPx));
    await waitFor(() => expect(widths()).toEqual(new Set([900])));

    const stored = post.mock.calls.length;
    arrive(bytes);
    await waitFor(() => expect(post.mock.calls.length).toBeGreaterThan(stored));
    await act(async () => void (await Promise.all(post.mock.results.map(({ value }) => value))));
    expect(widths()).toEqual(new Set([900]));
  });
});

describe("a sample in one ink, laid anew with another name", () => {
  it("keeps what was ticked on the ink, and how each picture of the logo was set", async () => {
    const { user, editor, document } = await openSamples();
    await user.click(screen.getByRole("radio", { name: "1 màu" }));
    await lay(user, "Đồng hoa");
    await user.click(screen.getByRole("button", { name: "Thêm logo" }));
    const file = new File([pngBytes(1200, 600)], "quan.png", { type: "image/png" });
    await user.upload(await screen.findByLabelText("Kéo thả hoặc chọn ảnh"), file);
    const logos = () => elementsOf(document()).filter((el) => el.type === "image");
    await waitFor(() => expect(logos().length).toBeGreaterThan(1));
    const last = logos().at(-1)!;
    act(() =>
      editor.apply((doc) => {
        const inks = doc.print!.inks.map((ink) => ({ ...ink, name: "Nhũ đồng" }));
        const oneInk = { ...last.oneInk!, amount: 33 };
        const set = updateElement(doc, "BODY", last.id, { oneInk });
        return { ...set, print: { ...set.print!, inks } };
      }),
    );
    const amounts = logos().map(({ oneInk }) => oneInk?.amount);
    expect(new Set(amounts).size).toBe(2);
    await user.type(nameField(), "Phin");
    expect(nameOn(document())).toBe("phin");
    expect(logos().map(({ oneInk }) => oneInk?.amount)).toEqual(amounts);
    expect(document().print!.inks.map(({ name }) => name)).toEqual(["Nhũ đồng"]);
  });
});

describe("the colours of a sample", () => {
  const coloursOn = (doc: DesignDocument) =>
    new Set(elementsOf(doc).flatMap((el) => (el.type === "shape" ? el.colors : [])));

  it("change on the design with the palette", async () => {
    const { user, document } = await openSamples();
    await lay(user, "Đồng hoa");
    const own = coloursOn(document());
    await user.click(screen.getByRole("radio", { name: "Biển" }));
    expect(coloursOn(document())).not.toEqual(own);
    await user.click(screen.getByRole("radio", { name: "Màu gốc" }));
    expect(coloursOn(document())).toEqual(own);
  });

  it("go back with the step that changed them, and stay so while the name is typed", async () => {
    const { user, document } = await openSamples();
    await lay(user, "Đồng hoa");
    const own = coloursOn(document());
    await user.click(screen.getByRole("radio", { name: "Biển" }));
    await user.keyboard("{Control>}z{/Control}");
    expect(screen.getByRole("radio", { name: "Màu gốc" })).toBeChecked();
    await user.type(nameField(), "Phin");
    expect(coloursOn(document())).toEqual(own);
  });

  it("stay as chosen for the samples still to come", async () => {
    const { user, document } = await openSamples();
    await user.click(screen.getByRole("radio", { name: "Biển" }));
    await lay(user, "Đồng hoa");
    await user.keyboard("{Control>}z{/Control}");
    expect(elementsOf(document())).toEqual([]);
    expect(screen.getByRole("radio", { name: "Biển" })).toBeChecked();
  });

  it("are the one ink of a design in one", async () => {
    const { user, document } = await openSamples([textEl("own", { color: "#000000" })]);
    await user.click(screen.getByRole("radio", { name: "1 màu" }));
    expect(screen.queryByRole("radiogroup", { name: "Bộ màu" })).not.toBeInTheDocument();
    await user.click(tile("Đồng hoa"));
    await user.click(await screen.findByRole("button", { name: "Thay bằng mẫu" }));
    await waitFor(() => expect(namesOn(document()).length).toBeGreaterThan(0));
    expect(coloursOn(document())).toEqual(new Set(["#000000"]));
    expect(tile("Đồng hoa")).toHaveAttribute("aria-pressed", "true");
  });
});
