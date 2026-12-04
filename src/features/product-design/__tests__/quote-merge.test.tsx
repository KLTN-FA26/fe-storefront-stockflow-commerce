import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/error";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { registerCustomerAddressMockRoutes } from "@/lib/api/mock-customer-addresses";
import { seedMockAddresses } from "@/lib/api/mock-fixtures/customer-addresses";
import { stableGuid } from "@/lib/api/mock-fixtures/design-rows";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { notMergeableText } from "@/lib/domain/quote-merge-ask";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, addProjectQuoteLines, createProject } from "../api";
import { ProjectMergeAsk } from "../components/project-merge-ask";
import { QuotePreparationFields } from "../components/quote-preparation-fields";
import { useQuotePreparation } from "../components/use-quote-preparation";
import { mergeConflictsFromOptions } from "../quote-options-rules";
import { quoteOptionsDtoSchema } from "../quote-options-dto";
import type { ProjectQuoteRequestInput } from "../types";
import { designBackend, type DesignBackend } from "./design-backend";

// Flow audit 2026-12-03 §4: "Gộp vào báo giá QT-… đang làm" beside "Báo giá riêng".

const [defaultAddress] = seedMockAddresses("customer");
const input = { lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 25 }] };
const DRAFT_DEAL = "5a1e0000-0000-4000-8000-000000000001";
const SENT_DEAL = "5a1e0000-0000-4000-8000-000000000002";
const SIGNED_DEAL = "5a1e0000-0000-4000-8000-000000000003";

let backend: DesignBackend;

function Harness({
  projectId,
  send,
  refusal,
}: {
  projectId: string;
  send: (input: ProjectQuoteRequestInput) => void;
  refusal?: ApiError;
}) {
  const state = useQuotePreparation(projectId, undefined, undefined, { allowMerge: true });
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

const deal = (quoteId: string, extra: Record<string, unknown>) => ({
  kind: "QUOTE",
  quoteId,
  quoteVersion: 4,
  status: "DRAFT",
  deliveryAddressId: defaultAddress!.addressId,
  ...extra,
});

function optionsWith(projectId: string, deals: unknown[]) {
  registerMockRoute("GET", "/design-projects/:id/quote-options", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: {
        project: { id: projectId, name: "Bộ ly", status: "ACTIVE" },
        deliveryAddress: { id: defaultAddress!.addressId },
        deals,
        designs: [
          { designId: MOCK_DESIGN_IDS.approved, name: "Ly", status: "APPROVED", alreadyOn: [] },
        ],
      },
    },
  }));
}

async function project() {
  const created = await createProject({ name: "Bộ ly" });
  await addDesignToProject(created.id, MOCK_DESIGN_IDS.approved);
  return created.id;
}

/** The design mock's one deal of a project (`design-store-merge.ts`), at version 1. */
const mockDealOf = (projectId: string) => stableGuid(`deal:${projectId}`);

const optionReads = () =>
  backend.get.mock.calls.filter(([url]) => String(url).includes("quote-options")).length;

beforeEach(async () => {
  signIn();
  backend = await designBackend();
  registerCustomerAddressMockRoutes();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("choosing where the request goes", () => {
  it("strips stale address and delivery plans at the API boundary for a merge", async () => {
    const id = await project();
    const destination = { kind: "MERGE" as const, quoteId: mockDealOf(id), quoteVersion: 1 };
    await addProjectQuoteLines(id, {
      ...input,
      destination,
      deliveryAddressId: defaultAddress!.addressId,
      desiredDeliveryDate: "2030-12-10",
      desiredDeliveryDates: ["2030-12-10", "2030-12-20"],
    });
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      ...input,
      destination,
    });
  });
  it("offers the mergeable deals, explains the others and sends MERGE with the version read", async () => {
    const user = userEvent.setup();
    const id = await project();
    optionsWith(id, [
      deal(DRAFT_DEAL, { quoteNumber: "QT-20261203-0004", mergeable: true }),
      deal(SIGNED_DEAL, {
        quoteNumber: "QT-20261203-0009",
        mergeable: false,
        notMergeableReason: "CUSTOMER_SIGNED",
      }),
    ]);
    const send = vi.fn();
    renderWithProviders(<Harness projectId={id} send={send} />);

    const group = await screen.findByRole("radiogroup", { name: M.destination }, { timeout: 3000 });
    expect(within(group).getByRole("radio", { name: new RegExp(M.separate) })).toBeChecked();
    expect(within(group).getByRole("radio", { name: /QT-20261203-0009/ })).toBeDisabled();
    expect(within(group).getByText(notMergeableText("CUSTOMER_SIGNED"))).toBeInTheDocument();

    await user.click(within(group).getByRole("radio", { name: /QT-20261203-0004/ }));
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({
        ...input,
        destination: { kind: "MERGE", quoteId: DRAFT_DEAL, quoteVersion: 4 },
      }),
    );
  });

  it("sends the address's own request when 'Báo giá riêng' stays chosen", async () => {
    const user = userEvent.setup();
    const id = await project();
    optionsWith(id, [deal(DRAFT_DEAL, { quoteNumber: "QT-20261203-0004", mergeable: true })]);
    const send = vi.fn();
    renderWithProviders(<Harness projectId={id} send={send} />);

    await screen.findByRole("radio", { name: /QT-20261203-0004/ }, { timeout: 3000 });
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({ ...input, deliveryAddressId: defaultAddress!.addressId }),
    );
  });

  it("warns that a SENT quote goes back to Sales once chosen", async () => {
    const user = userEvent.setup();
    const id = await project();
    optionsWith(id, [
      deal(SENT_DEAL, { quoteNumber: "QT-20261203-0005", status: "SENT", mergeable: true }),
    ]);
    renderWithProviders(<Harness projectId={id} send={vi.fn()} />);

    const option = await screen.findByRole(
      "radio",
      { name: /QT-20261203-0005/ },
      { timeout: 3000 },
    );
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    await user.click(option);
    expect(screen.getByRole("note")).toHaveTextContent(M.sentGoesBack("QT-20261203-0005"));
  });

  it("re-reads the options and asks again when the quote moved (QUOTE_MERGE_TARGET_CHANGED)", async () => {
    const user = userEvent.setup();
    const id = await project();
    optionsWith(id, [deal(DRAFT_DEAL, { quoteNumber: "QT-20261203-0004", mergeable: true })]);
    const send = vi.fn();
    const refusal = new ApiError(409, "QUOTE_MERGE_TARGET_CHANGED", "Changed");
    renderWithProviders(<Harness projectId={id} send={send} refusal={refusal} />);

    await user.click(
      await screen.findByRole("radio", { name: /QT-20261203-0004/ }, { timeout: 3000 }),
    );
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const before = optionReads();

    expect(await screen.findByText(M.targetChanged("QT-20261203-0004"))).toBeInTheDocument();
    // Nothing is chosen any more: the customer picks again; nothing is sent again on its own.
    for (const radio of screen.getAllByRole("radio")) expect(radio).not.toBeChecked();
    await waitFor(() => expect(optionReads()).toBeGreaterThanOrEqual(before));
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    expect(await screen.findByText(M.chooseDestination)).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("says why when the quote takes no merge any more (QUOTE_MERGE_TARGET_INVALID)", async () => {
    const user = userEvent.setup();
    const id = await project();
    optionsWith(id, [deal(DRAFT_DEAL, { quoteNumber: "QT-20261203-0004", mergeable: true })]);
    const refusal = new ApiError(409, "QUOTE_MERGE_TARGET_INVALID", "Invalid", [], undefined, {
      reason: "EXPIRED",
    });
    renderWithProviders(<Harness projectId={id} send={vi.fn()} refusal={refusal} />);

    await user.click(
      await screen.findByRole("radio", { name: /QT-20261203-0004/ }, { timeout: 3000 }),
    );
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    expect(
      await screen.findByText(new RegExp(notMergeableText("EXPIRED").slice(0, 20))),
    ).toBeInTheDocument();
  });
});

describe("mergeConflictsFromOptions", () => {
  it("names only the designs already on the target quote, with REPLACE or ADD", () => {
    const options = quoteOptionsDtoSchema.parse({
      project: { id: DRAFT_DEAL, name: "Bộ ly", status: "ACTIVE" },
      deliveryAddress: {},
      deals: [deal(DRAFT_DEAL, { quoteNumber: "QT-1", mergeable: true })],
      designs: [
        {
          designId: MOCK_DESIGN_IDS.approved,
          name: "Ly",
          status: "APPROVED",
          alreadyOn: [{ where: "QUOTE", quoteId: DRAFT_DEAL, number: "QT-1", cartons: 40 }],
        },
      ],
    });
    const target = options.deals[0]!;
    const conflicts = mergeConflictsFromOptions(options, input, target);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      designId: MOCK_DESIGN_IDS.approved,
      reason: "MERGE",
      choices: ["REPLACE", "ADD"],
    });
    expect(mergeConflictsFromOptions(options, input, { ...target, quoteId: SENT_DEAL })).toEqual(
      [],
    );
  });
});

describe("a waiting merge ask on the project page", () => {
  it.each(["CLOSE", "SEPARATE"] as const)(
    "says 'Chờ Sale thêm vào …' and withdraws it with %s chosen explicitly",
    async (mode) => {
      const user = userEvent.setup();
      const id = await project();
      const { request } = await addProjectQuoteLines(id, {
        ...input,
        destination: { kind: "MERGE", quoteId: mockDealOf(id), quoteVersion: 1 },
      });
      renderWithProviders(<ProjectMergeAsk projectId={id} request={request} offered />);

      expect(screen.getByText(M.waiting(null))).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: M.withdraw }));
      const dialog = await screen.findByRole("dialog");
      const confirm = within(dialog).getByRole("button", { name: M.withdrawConfirm });
      expect(confirm).toBeDisabled();
      await user.click(
        within(dialog).getByRole("radio", {
          name: new RegExp(mode === "CLOSE" ? M.withdrawClose : M.withdrawSeparate),
        }),
      );
      await user.click(confirm);
      await waitFor(() =>
        expect(backend.post).toHaveBeenCalledWith(
          `/design-project-quote-requests/${request.id}/merge-withdrawal`,
          { mode },
        ),
      );
    },
  );

  it("is hidden without the permission to change the requests", async () => {
    const id = await project();
    const { request } = await addProjectQuoteLines(id, {
      ...input,
      destination: { kind: "MERGE", quoteId: mockDealOf(id), quoteVersion: 1 },
    });
    renderWithProviders(<ProjectMergeAsk projectId={id} request={request} offered={false} />);
    expect(screen.getByText(M.waiting(null))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: M.withdraw })).not.toBeInTheDocument();
  });

  it("shows nothing for an ordinary request", async () => {
    const id = await project();
    const { request } = await addProjectQuoteLines(id, input);
    const { container } = renderWithProviders(
      <ProjectMergeAsk projectId={id} request={request} offered />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
