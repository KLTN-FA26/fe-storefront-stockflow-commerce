import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";

import { ApiError } from "@/lib/api/error";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { registerCustomerAddressMockRoutes } from "@/lib/api/mock-customer-addresses";
import { seedMockAddresses } from "@/lib/api/mock-fixtures/customer-addresses";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { goongFake } from "@/test/goong-js-fake";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { MapKeyProvider } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { createProject, addDesignToProject, addProjectQuoteLines } from "../api";
import { QuotePreparationFields } from "../components/quote-preparation-fields";
import { useQuotePreparation } from "../components/use-quote-preparation";

import { designBackend } from "./design-backend";

import type { ProjectQuoteRequestInput } from "../types";

vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"));

const [defaultAddress, otherAddress, billing] = seedMockAddresses("customer");
const input = { lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 25 }] };
function Harness({
  projectId,
  send,
  refusal,
}: {
  projectId: string;
  send: (input: ProjectQuoteRequestInput) => void;
  refusal?: ApiError;
}) {
  const state = useQuotePreparation(projectId);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void state.prepare(input).then((prepared) => {
          if (!prepared) return;
          send(prepared);
          if (refusal) state.capture(refusal, input);
        });
      }}
    >
      <QuotePreparationFields state={state} />
      <Button type="submit" disabled={state.blocked}>
        Gửi yêu cầu
      </Button>
    </form>
  );
}
async function project() {
  const project = await createProject({ name: "Bộ ly" });
  await addDesignToProject(project.id, MOCK_DESIGN_IDS.approved);
  return project.id;
}
beforeEach(async () => {
  goongFake.reset();
  signIn();
  await designBackend();
  registerCustomerAddressMockRoutes();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("quote preparation: address and explicit already-asked intent", () => {
  it("defaults to SHIPPING, excludes BILLING, and sends another address when picked", async () => {
    const user = userEvent.setup();
    const id = await project();
    const send = vi.fn();
    renderWithProviders(<Harness projectId={id} send={send} />);
    await waitFor(() =>
      expect(screen.getByLabelText(L.address)).toHaveTextContent(defaultAddress!.line1),
    );
    await user.click(screen.getByLabelText(L.address));
    expect(
      screen.queryByRole("option", { name: new RegExp(billing!.line1) }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: new RegExp(otherAddress!.line1) }));
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({ ...input, deliveryAddressId: otherAddress!.addressId }),
    );
  });
  it("shows the chosen address on the map, with a pin that does not move", async () => {
    const user = userEvent.setup();
    const id = await project();
    renderWithProviders(
      <MapKeyProvider mapKey="test-key">
        <Harness projectId={id} send={vi.fn()} />
      </MapKeyProvider>,
    );
    await screen.findByRole("img", { name: "Ghim vị trí" });
    expect(screen.getByRole("region", { name: "Bản đồ vị trí" })).toBeInTheDocument();
    expect(goongFake.pin().lngLat).toEqual([defaultAddress!.longitude, defaultAddress!.latitude]);
    expect(goongFake.pin().draggable).toBe(false);
    await user.click(screen.getByLabelText(L.address));
    await user.click(screen.getByRole("option", { name: new RegExp(otherAddress!.line1) }));
    await waitFor(() =>
      expect(goongFake.pin().lngLat).toEqual([otherAddress!.longitude, otherAddress!.latitude]),
    );
  });
  it.each(["REPLACE", "ADD"] as const)(
    "requires the customer's %s choice before changing a same-address request",
    async (choice) => {
      const user = userEvent.setup();
      const id = await project();
      await addProjectQuoteLines(id, {
        lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 10 }],
      });
      const send = vi.fn();
      renderWithProviders(<Harness projectId={id} send={send} />);
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled(),
      );
      await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
      const label = choice === "REPLACE" ? "Đổi số thùng thành 25 thùng" : "Cộng thêm 25 thùng";
      await screen.findByRole("radio", { name: label }, { timeout: 3000 });
      expect(send).not.toHaveBeenCalled();
      expect(screen.getByText(/^Đang có 10 thùng trong yêu cầu đang mở\./)).toBeInTheDocument();
      expect(screen.queryByRole("radio", { name: L.separate })).not.toBeInTheDocument();
      await user.click(screen.getByRole("radio", { name: label }));
      await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
      await waitFor(() =>
        expect(send).toHaveBeenCalledWith({
          deliveryAddressId: defaultAddress!.addressId,
          lines: [{ ...input.lines[0], whenAlreadyAsked: choice }],
        }),
      );
    },
  );
  it("maps a racing 409's details to SEPARATE only, saying the quote takes no merge now", async () => {
    const user = userEvent.setup();
    const id = await project();
    const send = vi.fn();
    const refusal = new ApiError(
      409,
      "QUOTE_REQUEST_DESIGN_ALREADY_ASKED",
      "Choose",
      [{ field: "lines[0].whenAlreadyAsked", message: "Chọn cách xử lý" }],
      undefined,
      {
        conflicts: [
          {
            index: 0,
            designId: MOCK_DESIGN_IDS.approved,
            where: "QUOTE",
            quoteId: "5a1e0000-0000-4000-8000-000000000001",
            quoteNumber: "QT-20261203-0004",
            cartonsNow: 50,
            cartonsAsked: 25,
            choices: ["SEPARATE"],
            reason: "USE_MERGE",
          },
        ],
      },
    );
    renderWithProviders(<Harness projectId={id} send={send} refusal={refusal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    const separate = await screen.findByRole("radio", { name: L.separate }, { timeout: 3000 });
    expect(screen.getByText(/QT-20261203-0004/)).toBeInTheDocument();
    // No deal in quote-options takes a merge: only the separate quote is offered, and why.
    expect(screen.getByText((said) => said.endsWith(M.mergeThereUnavailable))).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Đổi số thùng/ })).not.toBeInTheDocument();
    await user.click(separate);
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith({
        deliveryAddressId: defaultAddress!.addressId,
        lines: [{ ...input.lines[0], whenAlreadyAsked: "SEPARATE" }],
      }),
    );
  });
  it("explains ALREADY_QUOTED_AS_ASKED with the quote's link and offers SEPARATE only", async () => {
    const user = userEvent.setup();
    const id = await project();
    const quoteId = "5a1e0000-0000-4000-8000-000000000001";
    const refusal = new ApiError(
      409,
      "QUOTE_REQUEST_DESIGN_ALREADY_ASKED",
      "Choose",
      [{ field: "lines[0].whenAlreadyAsked", message: "Chọn cách xử lý" }],
      undefined,
      {
        conflicts: [
          {
            index: 0,
            designId: MOCK_DESIGN_IDS.approved,
            where: "QUOTE",
            quoteId,
            quoteNumber: "QT-20261203-0004",
            cartonsNow: 25,
            cartonsAsked: 25,
            choices: ["SEPARATE"],
            reason: "ALREADY_QUOTED_AS_ASKED",
          },
        ],
      },
    );
    renderWithProviders(<Harness projectId={id} send={vi.fn()} refusal={refusal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await screen.findByRole("radio", { name: L.separate }, { timeout: 3000 });
    expect(
      screen.getByText(L.alreadyQuotedAsAsked("QUOTE", "QT-20261203-0004")),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${L.viewQuote} QT-20261203-0004` })).toHaveAttribute(
      "href",
      `/account/quotes/${quoteId}`,
    );
    expect(screen.queryByRole("radio", { name: /Đổi số thùng|Cộng thêm/ })).not.toBeInTheDocument();
  });
  it("fails open: sends the ask with a note when quote-options cannot be read", async () => {
    const user = userEvent.setup();
    const id = await project();
    registerMockRoute("GET", "/design-projects/:id/quote-options", () => ({
      status: 503,
      data: { success: false, errorCode: "UNAVAILABLE" },
      headers: {},
    }));
    const send = vi.fn();
    renderWithProviders(<Harness projectId={id} send={send} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({ ...input, deliveryAddressId: defaultAddress!.addressId }),
    );
    expect(screen.getByText(L.optionsUnchecked)).toBeInTheDocument();
    expect(screen.queryByText(L.optionsError)).not.toBeInTheDocument();
  });
  it("fails open, then asks the BE's REPLACE / ADD choice when the send is refused", async () => {
    const user = userEvent.setup();
    const id = await project();
    registerMockRoute("GET", "/design-projects/:id/quote-options", () => ({
      status: 503,
      data: { success: false, errorCode: "UNAVAILABLE" },
      headers: {},
    }));
    const refusal = new ApiError(
      409,
      "QUOTE_REQUEST_DESIGN_ALREADY_ASKED",
      "Choose",
      [{ field: "lines[0].whenAlreadyAsked", message: "Chọn cách xử lý" }],
      undefined,
      {
        conflicts: [
          {
            index: 0,
            designId: MOCK_DESIGN_IDS.approved,
            where: "REQUEST",
            cartonsNow: 10,
            cartonsAsked: 25,
            choices: ["REPLACE", "ADD"],
          },
        ],
      },
    );
    const send = vi.fn();
    renderWithProviders(<Harness projectId={id} send={send} refusal={refusal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    const add = await screen.findByRole("radio", { name: "Cộng thêm 25 thùng" }, { timeout: 3000 });
    expect(screen.getByRole("radio", { name: "Đổi số thùng thành 25 thùng" })).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
    // The choice is asked before the second send, which carries it.
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    expect(send).toHaveBeenCalledTimes(1);
    await user.click(add);
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith({
        deliveryAddressId: defaultAddress!.addressId,
        lines: [{ ...input.lines[0], whenAlreadyAsked: "ADD" }],
      }),
    );
  });
  it("places a 400 address refusal under the address control", async () => {
    const user = userEvent.setup();
    const id = await project();
    const refusal = new ApiError(400, "QUOTE_REQUEST_ADDRESS_INVALID", "Invalid", [
      { field: "deliveryAddressId", message: "Invalid" },
    ]);
    renderWithProviders(<Harness projectId={id} send={vi.fn()} refusal={refusal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await screen.findByText(L.addressInvalid, undefined, { timeout: 3000 });
    expect(screen.getByLabelText(L.address)).toHaveAttribute("aria-invalid", "true");
  });
});

it("reads live-quote options before posting and never offers REPLACE or ADD for a deal", async () => {
  const user = userEvent.setup();
  const id = await project();
  registerMockRoute("GET", "/design-projects/:id/quote-options", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: {
        project: { id, name: "Bộ ly", status: "ACTIVE" },
        deliveryAddress: { id: defaultAddress!.addressId },
        deals: [],
        designs: [
          {
            designId: MOCK_DESIGN_IDS.approved,
            name: "Ly",
            status: "APPROVED",
            alreadyOn: [
              {
                where: "QUOTE",
                quoteId: "5a1e0000-0000-4000-8000-000000000001",
                number: "QT-002",
                cartons: 60,
              },
            ],
          },
        ],
      },
    },
  }));
  const send = vi.fn();
  renderWithProviders(<Harness projectId={id} send={send} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Gửi yêu cầu" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
  await screen.findByRole("radio", { name: L.separate }, { timeout: 3000 });
  expect(screen.getByText(/QT-002/)).toBeInTheDocument();
  expect(send).not.toHaveBeenCalled();
  expect(screen.queryByRole("radio", { name: /Đổi số thùng|Cộng thêm/ })).not.toBeInTheDocument();
});
