import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { PERM } from "@/lib/auth/permission-codes";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { pickDate } from "@/test/date-picker";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import {
  addDesignToProject,
  addProjectQuoteLines,
  archiveProject,
  createProject,
  getDesign,
  getProject,
  listProjectQuoteRequests,
} from "../api";
import { DesignCard } from "../components/design-card";
import type { Design } from "../types";
import { designBackend, type DesignBackend } from "./design-backend";

/** A day the picker offers (its years reach five ahead) and the "not in the past" rule allows. */
const FUTURE_DAY = `${new Date().getFullYear() + 1}-12-31`;

// "Thêm vào yêu cầu báo giá của dự án" on one design (owner decision 2026-12-01, BE PR #560) over the
// design mock: offered on a design of a project that can join its request, the body sent to
// `quote-request-lines`, the open request it starts from, the warning when an unapproved design
// would hold a request ready to quote, the BE's refusals, and the permission that offers it.

const { draft, returned, approved } = MOCK_DESIGN_IDS;
const LABEL = "Thêm vào yêu cầu báo giá của dự án";
// Several mock round trips (~0.2 s each) per test: room for a loaded parallel run.
vi.setConfig({ testTimeout: 15_000 });

const DEFAULT_ADDRESS_ID = "6f1c2a3b-4d5e-4f60-8a71-0b2c3d4e5f60";

const FIRST_READ = { timeout: 3000 } as const;
const DATE_LABEL = "Ngày giao mong muốn (không bắt buộc)";

let backend: DesignBackend;
beforeEach(async () => {
  signIn();
  backend = await designBackend();
  registerMockRoute("GET", "/identity/me/permissions", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: { roles: ["CUSTOMER"], permissions: Object.values(PERM), dataScope: "OWN" },
    },
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/** A project with the given designs, and each design as read now (with its project). */
async function projectWith(...ids: string[]) {
  const { id } = await createProject({ name: "Bộ ly quán Nhà Mình" });
  for (const designId of ids) await addDesignToProject(id, designId);
  const designs = await Promise.all(ids.map((designId) => getDesign(designId)));
  return { id, designs };
}

function renderCard(design: Design) {
  backend.post.mockClear();
  return renderWithProviders(<DesignCard design={design} />);
}

/** The card's primary button (an approved design), or its "more" menu's item (any other). */
async function openDialog(user: ReturnType<typeof userEvent.setup>, design: Design) {
  const name = `${LABEL}: ${design.name}`;
  if (design.status === "APPROVED") {
    await user.click(await screen.findByRole("button", { name }, FIRST_READ));
  } else {
    await user.click(screen.getByRole("button", { name: `Thao tác khác với ${design.name}` }));
    await user.click(await screen.findByRole("menuitem", { name }));
  }
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByLabelText("Số thùng mong muốn", undefined, FIRST_READ);
  return dialog;
}

const lineCalls = () =>
  backend.post.mock.calls.filter(([url]) => String(url).endsWith("/quote-request-lines"));

describe("Thêm vào yêu cầu báo giá của dự án", () => {
  it("is the approved card's primary button and opens a request through quote-request-lines (201)", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved);
    const design = designs[0]!;
    renderCard(design);
    const button = await screen.findByRole(
      "button",
      { name: `${LABEL}: ${design.name}` },
      FIRST_READ,
    );
    expect(button).toHaveAttribute("data-variant", "default");
    expect(button).toHaveTextContent(LABEL);
    const dialog = await openDialog(user, design);

    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "50");
    await pickDate(
      user,
      within(dialog).getByLabelText("Ngày giao mong muốn (không bắt buộc)"),
      FUTURE_DAY,
    );
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    expect(
      await within(dialog).findByText(
        "Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 50 }],
      desiredDeliveryDate: FUTURE_DAY,
    });
    // The single design's endpoint is gone (404): nothing reads or writes it any more.
    const paths = [...backend.get.mock.calls, ...backend.post.mock.calls].map(([url]) => url);
    expect(paths.filter((url) => /^\/designs\/[^/]+\/quote-requests/.test(String(url)))).toEqual(
      [],
    );
    expect(within(dialog).getByRole("link", { name: "Chat với Sale" })).toHaveAttribute(
      "href",
      `/chat/new?kind=DESIGN_PROJECT&id=${id}`,
    );
  });

  it("checks the fields before sending: cartons required and a whole number in range", async () => {
    const user = userEvent.setup();
    const { designs } = await projectWith(approved);
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);

    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));
    expect(await within(dialog).findByText("Nhập số thùng mong muốn.")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "0");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));
    expect(await within(dialog).findByText("Số thùng từ 1 đến 1.000.000.")).toBeInTheDocument();
    expect(lineCalls()).toEqual([]);
    expect(within(dialog).getAllByText("Gợi ý").length).toBeGreaterThan(0);
  });

  it("starts from the open request when the design is on it, and changes its cartons only (200)", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved, returned);
    await addProjectQuoteLines(id, {
      lines: [
        { designId: approved, cartons: 10 },
        { designId: returned, cartons: 4 },
      ],
    });
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);

    expect(within(dialog).getByText(/đã có trong yêu cầu đang mở/)).toBeInTheDocument();
    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
    expect(cartons).toHaveValue(10);
    await user.clear(cartons);
    await user.type(cartons, "25");
    // Asked at once, before any send (K5).
    await user.click(await within(dialog).findByRole("radio", { name: /Đổi số thùng thành/ }));
    await user.click(within(dialog).getByRole("button", { name: "Cập nhật yêu cầu" }));

    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    // One line sent: the other line of the request stays as it was (the endpoint adds).
    expect(lineCalls()).toEqual([
      [
        `/design-projects/${id}/quote-request-lines`,
        {
          deliveryAddressId: DEFAULT_ADDRESS_ID,
          lines: [{ designId: approved, cartons: 25, whenAlreadyAsked: "REPLACE" }],
        },
      ],
    ]);
  });

  it("asks Đổi or Cộng thêm as soon as other cartons are typed for a design already asked, before any send (K5)", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved);
    await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);
    // The same cartons as on the request: nothing to ask. (The mock's deal adds the destination
    // radios, "Báo giá riêng" / "Gộp vào …", which are not a question about the design.)
    expect(within(dialog).queryByRole("radio", { name: /Đổi số thùng|Cộng thêm/ })).toBeNull();

    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
    await user.clear(cartons);
    await user.type(cartons, "25");

    expect(
      await within(dialog).findByRole("radio", { name: "Đổi số thùng thành 25 thùng" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Cộng thêm 25 thùng" })).toBeInTheDocument();
    expect(lineCalls()).toEqual([]);
    // The choice made before the send is the one sent: one press, no second round.
    await user.click(within(dialog).getByRole("radio", { name: "Cộng thêm 25 thùng" }));
    await user.click(within(dialog).getByRole("button", { name: "Cập nhật yêu cầu" }));
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(lineCalls()[0]?.[1]).toMatchObject({
      lines: [{ designId: approved, cartons: 25, whenAlreadyAsked: "ADD" }],
    });
  });

  it("keeps the buttons in a footer outside the part that scrolls (K5)", async () => {
    const user = userEvent.setup();
    const { designs } = await projectWith(approved);
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);
    const send = within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" });
    const footer = send.closest("[data-slot='dialog-footer']");
    expect(footer).not.toBeNull();
    expect(footer).toHaveClass("shrink-0");
    // The fields scroll; the footer is not inside them.
    const fields = within(dialog).getByLabelText("Số thùng mong muốn").closest(".overflow-y-auto");
    expect(fields).not.toBeNull();
    expect(fields?.contains(send)).toBe(false);
  });

  it("warns that the quote will wait when a returned design joins a request whose every line is approved", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved, returned);
    await addProjectQuoteLines(id, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 10 }],
    });
    const design = designs[1]!;
    expect(design.status).toBe("DRAFT");
    renderCard(design);
    // Not the card's primary action: the returned draft's is to fix it.
    expect(
      await screen.findByRole("link", { name: `Tiếp tục thiết kế ${design.name}` }, FIRST_READ),
    ).toBeInTheDocument();
    const dialog = await openDialog(user, design);

    expect(within(dialog).getByText("Báo giá sẽ chờ bản chưa duyệt")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "8");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(lineCalls()).toEqual([
      [
        `/design-projects/${id}/quote-request-lines`,
        { deliveryAddressId: DEFAULT_ADDRESS_ID, lines: [{ designId: returned, cartons: 8 }] },
      ],
    ]);
  });

  it("does not warn when the request already waits for a design, or none is open", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved, returned);
    renderCard(designs[1]!);
    let dialog = await openDialog(user, designs[1]!);
    expect(within(dialog).queryByText(/báo giá sẽ chờ/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Huỷ" }));

    await addProjectQuoteLines(id, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: returned, cartons: 3 }],
    });
    renderCard(designs[0]!);
    dialog = await openDialog(user, designs[0]!);
    expect(within(dialog).queryByText(/báo giá sẽ chờ/)).not.toBeInTheDocument();
  });

  it("is not offered on a design in no project, nor on a draft never sent for review", async () => {
    // The seeded approved design is in no project: there is no request for it to join.
    const loose = await getDesign(approved);
    expect(loose.project).toBeNull();
    renderCard(loose);
    // Its way to a quote is "Xin báo giá", which picks or makes a project first (UX round 3, K3).
    await screen.findByRole("button", { name: `Xin báo giá: ${loose.name}` }, FIRST_READ);
    expect(screen.queryByRole("button", { name: new RegExp(LABEL) })).toBeNull();

    const { designs } = await projectWith(draft);
    const view = renderCard(designs[0]!);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: `Thao tác khác với ${designs[0]!.name}` }),
    );
    await screen.findByRole("menu");
    expect(screen.queryByRole("menuitem", { name: new RegExp(LABEL) })).toBeNull();
    view.unmount();
  });

  it("in a closed project, is offered on an approved design only", async () => {
    const { id } = await projectWith(approved, returned);
    await archiveProject(id, { version: (await getProject(id)).version });
    const [approvedNow, returnedNow] = await Promise.all([
      getDesign(approved),
      getDesign(returned),
    ]);
    expect(approvedNow.project?.status).toBe("ARCHIVED");

    renderCard(approvedNow);
    expect(
      await screen.findByRole("button", { name: `${LABEL}: ${approvedNow.name}` }, FIRST_READ),
    ).toBeInTheDocument();

    const user = userEvent.setup();
    renderCard(returnedNow);
    await user.click(screen.getByRole("button", { name: `Thao tác khác với ${returnedNow.name}` }));
    await screen.findByRole("menu");
    expect(screen.queryByRole("menuitem", { name: new RegExp(LABEL) })).toBeNull();
  });

  it("puts the BE's refusal of the line's cartons under the cartons field", async () => {
    const user = userEvent.setup();
    const { designs } = await projectWith(approved);
    renderCard(designs[0]!);
    backend.post.mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ.", [
        { field: "lines[0].cartons", message: "Số thùng từ 1 đến 1.000.000.", code: "Max" },
      ]),
    );
    const dialog = await openDialog(user, designs[0]!);
    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
    await user.type(cartons, "999");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    await waitFor(() => expect(cartons).toHaveAttribute("aria-invalid", "true"));
    expect(within(dialog).getByText("Số thùng từ 1 đến 1.000.000.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Dữ liệu không hợp lệ.")).not.toBeInTheDocument();
  });

  it("starts the date blank and keeps the open request's date when left so (no date sent)", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved, returned);
    await addProjectQuoteLines(id, {
      lines: [{ designId: returned, cartons: 4 }],
      desiredDeliveryDate: FUTURE_DAY,
    });
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);

    const date = within(dialog).getByLabelText(DATE_LABEL);
    expect(date).toHaveTextContent("Chọn ngày");
    const [y, m, d] = FUTURE_DAY.split("-");
    expect(within(dialog).getByText(`Hiện tại: ${d}/${m}/${y}`)).toBeInTheDocument();
    expect(date).toHaveAccessibleDescription(/Hiện tại:/);

    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "9");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(lineCalls()).toEqual([
      [
        `/design-projects/${id}/quote-request-lines`,
        { deliveryAddressId: DEFAULT_ADDRESS_ID, lines: [{ designId: approved, cartons: 9 }] },
      ],
    ]);
    expect((await listProjectQuoteRequests(id))[0]?.desiredDeliveryDate).toBe(FUTURE_DAY);
  });

  it("says every batch the open request suggested, and sends no date so the BE keeps them all", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved, returned);
    const year = new Date().getFullYear() + 1;
    const dates = [`${year}-10-01`, `${year}-11-01`, `${year}-12-31`];
    await addProjectQuoteLines(id, {
      lines: [{ designId: returned, cartons: 4 }],
      desiredDeliveryDate: dates[0],
      desiredDeliveryDates: dates,
    });
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);

    expect(
      within(dialog).getByText(`Hiện tại: 3 đợt, 01/10/${year}–31/12/${year}`),
    ).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "9");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(lineCalls().at(-1)?.[1]).not.toHaveProperty("desiredDeliveryDate");
    expect(lineCalls().at(-1)?.[1]).not.toHaveProperty("desiredDeliveryDates");
    expect((await listProjectQuoteRequests(id))[0]?.desiredDeliveryDates).toEqual(dates);
  });

  it("is not stopped by an open request's date already past: it is not filled in, so not checked", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved);
    // The open request as the BE answers it once its day has passed.
    const pastRequests = [
      {
        id: "7d51f000-0000-4000-8000-0000000000a7",
        projectId: id,
        projectName: "Bộ ly quán Nhà Mình",
        status: "OPEN",
        version: 2,
        approvedCount: 1,
        lineCount: 1,
        desiredDeliveryDate: "2020-01-15",
        requestedAt: "2019-12-01T00:00:00Z",
        lines: [{ designId: approved, designName: "Ly", designStatus: "APPROVED", cartons: 3 }],
      },
    ];
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
      status: 200,
      data: { success: true, data: pastRequests },
      headers: {},
    }));
    registerMockRoute("GET", "/design-projects/:id/quote-options", () => ({
      status: 200,
      data: {
        success: true,
        data: {
          project: { id, name: "Bộ ly", status: "ACTIVE" },
          deliveryAddress: { id: DEFAULT_ADDRESS_ID },
          openRequest: pastRequests[0],
          deals: [],
          designs: [],
        },
      },
      headers: {},
    }));
    renderCard(designs[0]!);
    const dialog = await openDialog(user, designs[0]!);
    expect(within(dialog).getByText(/Hiện tại: 15\/01\/2020/)).toBeInTheDocument();

    // The same cartons asked again are no conflict (BE askedAgain): sent on the first click.
    await user.click(within(dialog).getByRole("button", { name: "Cập nhật yêu cầu" }));
    await waitFor(() => expect(lineCalls()).toHaveLength(1), FIRST_READ);
    expect(within(dialog).queryByRole("radio", { name: /Đổi số thùng thành/ })).toBeNull();
    expect(lineCalls()[0]?.[1]).toEqual({
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 3 }],
    });
    expect(within(dialog).queryByText(/phải từ hôm nay trở đi/)).not.toBeInTheDocument();
  });

  it("says a closed project takes approved designs only (409 DESIGN_PROJECT_ARCHIVED) and asks no more", async () => {
    const user = userEvent.setup();
    const { id, designs } = await projectWith(approved, returned);
    renderCard(designs[1]!);
    const dialog = await openDialog(user, designs[1]!);
    // The project is closed meanwhile, in another tab.
    await archiveProject(id, { version: (await getProject(id)).version });
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "5");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    expect(
      await within(dialog).findByText(
        /Dự án đã đóng nên chỉ yêu cầu báo giá được cho bản đã duyệt\./,
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" })).toBeDisabled();
    expect(await listProjectQuoteRequests(id)).toEqual([]);
  });

  it("shows the BE's words for 409 DESIGN_NOT_APPROVED and asks no more", async () => {
    const user = userEvent.setup();
    const { designs } = await projectWith(approved);
    renderCard(designs[0]!);
    const message =
      "Bản nháp chưa gửi duyệt nên chưa yêu cầu báo giá được. Hãy gửi duyệt bản này trước.";
    backend.post.mockRejectedValueOnce(
      new ApiError(409, "DESIGN_NOT_APPROVED", message, undefined, undefined, {
        designIds: [approved],
      }),
    );
    const dialog = await openDialog(user, designs[0]!);
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "5");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    expect(await within(dialog).findByText(new RegExp(message))).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" })).toBeDisabled();
  });

  it("shows the BE's words for CUSTOMER_NOT_ACTIVE and does not let the customer ask again", async () => {
    const user = userEvent.setup();
    const { designs } = await projectWith(approved);
    renderCard(designs[0]!);
    const message =
      "Tài khoản khách hàng đang ở trạng thái SUSPENDED: chỉ khách đang hoạt động mới yêu cầu báo giá được.";
    backend.post.mockRejectedValueOnce(new ApiError(409, "CUSTOMER_NOT_ACTIVE", message));
    const dialog = await openDialog(user, designs[0]!);
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "5");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    expect(await within(dialog).findByText(new RegExp(message))).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" })).toBeDisabled();
  });

  it("offers a retry after a network failure", async () => {
    const user = userEvent.setup();
    const { designs } = await projectWith(approved);
    renderCard(designs[0]!);
    backend.post.mockRejectedValueOnce(
      new ApiError(0, "NETWORK_ERROR", "Không kết nối được máy chủ. Vui lòng kiểm tra mạng."),
    );
    const dialog = await openDialog(user, designs[0]!);
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "5");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    expect(await within(dialog).findByText(/Không kết nối được máy chủ/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Thử lại" }));
    expect(
      await within(dialog).findByText(
        "Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
  });

  it("is not offered without design-quote-requests:CREATE", async () => {
    const { designs } = await projectWith(approved);
    registerMockRoute("GET", "/identity/me/permissions", () => ({
      status: 200,
      data: {
        success: true,
        data: { roles: ["CUSTOMER"], permissions: ["design-designs:READ"], dataScope: "OWN" },
      },
      headers: {},
    }));
    renderCard(designs[0]!);
    await waitFor(() =>
      expect(backend.get.mock.calls.map(([url]) => url)).toContain("/identity/me/permissions"),
    );
    await screen.findByRole("link", { name: `Xem ${designs[0]!.name}` }, FIRST_READ);
    expect(screen.queryByRole("button", { name: new RegExp(LABEL) })).toBeNull();
  });
});

it("seeds cartons from the default shipping address's request when another address has a newer request", async () => {
  const user = userEvent.setup();
  const { id, designs } = await projectWith(approved);
  await addProjectQuoteLines(id, {
    deliveryAddressId: DEFAULT_ADDRESS_ID,
    lines: [{ designId: approved, cartons: 10 }],
  });
  await addProjectQuoteLines(id, {
    deliveryAddressId: "7a2d3b4c-5e6f-4a70-9b82-1c3d4e5f6a71",
    lines: [{ designId: approved, cartons: 20 }],
  });
  renderCard(designs[0]!);
  const dialog = await openDialog(user, designs[0]!);
  expect(within(dialog).getByLabelText("Số thùng mong muốn")).toHaveValue(10);
  expect(within(dialog).getByLabelText("Địa chỉ giao hàng")).toHaveTextContent("12 Nguyễn Huệ");
});
