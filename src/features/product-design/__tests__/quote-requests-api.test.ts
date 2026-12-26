import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { onMockChatEvent, type MockChatEvent } from "@/lib/api/mock-fixtures/wf02";
import { settle } from "@/test/fake-backend";

import {
  addDesignToProject,
  addProjectQuoteLines,
  archiveProject,
  createProject,
  editProjectQuoteRequest,
  getProject,
  listProjectQuoteRequests,
  withdrawProjectQuoteRequest,
} from "../api";
import { designBackend, type DesignBackend } from "./design-backend";

// A project's quote request (only a project asks a quote, BE PR #560) through the real client, the
// mock adapter and the design route table over a seeded store: the BE's paths, bodies and statuses
// (201 a new request, 200 changed or unchanged), `quote-request-lines` adding, `quote-requests`
// replacing under `requestId` + `version`, the rules of a closed project, and what the chat is told.

const { draft, returned, pending, approved } = MOCK_DESIGN_IDS;

// Several mock round trips (~0.2 s each) per test: room for a loaded parallel run.
vi.setConfig({ testTimeout: 15_000 });

/** 18:30 UTC on 18 Nov is already 19 Nov in Vietnam: "today" for the date rule is the 19th. */
const NOW = new Date("2026-11-18T18:30:00Z");

let backend: DesignBackend;
let events: MockChatEvent[];
let stopListening: () => void;
beforeEach(async () => {
  backend = await designBackend({ now: () => NOW });
  events = [];
  stopListening = onMockChatEvent((event) => events.push(event));
});
afterEach(() => {
  stopListening();
  vi.restoreAllMocks();
});

async function errorOf(request: Promise<unknown>) {
  const error = await request.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

/** A project holding the approved design, the returned draft and a draft never sent. */
async function project() {
  const made = await createProject({ name: "Bộ ly quán Nhà Mình" });
  for (const id of [approved, returned, draft]) await addDesignToProject(made.id, id);
  return made.id;
}

describe("the single design's request is gone (BE PR #560)", () => {
  it("answers 404 on POST and GET /designs/{id}/quote-requests", async () => {
    expect(
      await errorOf(api.post(`/designs/${approved}/quote-requests`, { cartons: 10 })),
    ).toMatchObject({ status: 404 });
    expect(await errorOf(api.get(`/designs/${approved}/quote-requests`))).toMatchObject({
      status: 404,
    });
  });
});

describe("quote-request-lines: adding designs", () => {
  it("opens a request (201, version 0), then adds to it (200): new cartons for a line on it, the others kept", async () => {
    const id = await project();
    const first = await addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 40 }],
      desiredDeliveryDate: "2026-12-20",
    });
    expect(backend.post).toHaveBeenLastCalledWith(`/design-projects/${id}/quote-request-lines`, {
      lines: [{ designId: approved, cartons: 40 }],
      desiredDeliveryDate: "2026-12-20",
    });
    expect(first).toMatchObject({
      created: true,
      request: {
        projectId: id,
        status: "OPEN",
        version: 0,
        approvedCount: 1,
        lineCount: 1,
        desiredDeliveryDate: "2026-12-20",
        lines: [{ designId: approved, cartons: 40, customerSku: expect.any(String) }],
      },
    });

    // A returned draft joins; no date sent keeps the request's.
    const added = await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 5 }] });
    expect(added).toMatchObject({
      created: false,
      request: {
        id: first.request.id,
        version: 1,
        approvedCount: 1,
        lineCount: 2,
        desiredDeliveryDate: "2026-12-20",
      },
    });
    const line = added.request.lines.find((l) => l.designId === returned);
    expect(line).toMatchObject({
      designStatus: "DRAFT",
      cartons: 5,
      returnReason: expect.any(String),
    });

    // The approved design takes the cartons sent now; the returned one stays; a date sent replaces.
    const again = await addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 60, whenAlreadyAsked: "REPLACE" }],
      desiredDeliveryDate: "2026-12-24",
    });
    expect(again.request.version).toBe(2);
    expect(again.request.desiredDeliveryDate).toBe("2026-12-24");
    expect(Object.fromEntries(again.request.lines.map((l) => [l.designId, l.cartons]))).toEqual({
      [approved]: 60,
      [returned]: 5,
    });
    expect(await listProjectQuoteRequests(id)).toHaveLength(1);
  });

  it("answers 200 without a change when asked exactly the same again, and tells nobody", async () => {
    const id = await project();
    const first = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 40 }] });
    const same = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 40 }] });
    expect(same).toMatchObject({ created: false, request: { version: first.request.version } });
    expect(events.map((e) => [e.type, "created" in e ? e.created : null])).toEqual([
      ["PROJECT_QUOTE_REQUESTED", true],
    ]);
    expect(events[0]).toMatchObject({
      payload: {
        scope: "PROJECT",
        requestId: first.request.id,
        projectId: id,
        status: "OPEN",
        lines: [{ designId: approved, cartons: 40, designStatus: "APPROVED" }],
      },
    });
  });

  it("refuses a draft never sent (409 DESIGN_NOT_APPROVED, details.designIds), a design outside the project, a past date", async () => {
    const id = await project();
    const notSent = await errorOf(
      addProjectQuoteLines(id, { lines: [{ designId: draft, cartons: 1 }] }),
    );
    expect(notSent).toMatchObject({ status: 409, code: "DESIGN_NOT_APPROVED" });
    expect(notSent.details).toEqual({ designIds: [draft] });
    expect(
      await errorOf(addProjectQuoteLines(id, { lines: [{ designId: pending, cartons: 1 }] })),
    ).toMatchObject({ status: 404, code: "NOT_FOUND" });
    const past = await errorOf(
      addProjectQuoteLines(id, {
        lines: [{ designId: approved, cartons: 1 }],
        desiredDeliveryDate: "2026-11-18",
      }),
    );
    expect(past.fieldErrors).toEqual({ desiredDeliveryDate: expect.any(String) });
    const cartons = await errorOf(
      addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 0 }] }),
    );
    expect(cartons.fieldErrors).toEqual({ "lines[0].cartons": expect.any(String) });
    expect(await listProjectQuoteRequests(id)).toEqual([]);
    expect(events).toEqual([]);
  });

  it("asks over approved designs of a closed project; any other is 409 DESIGN_PROJECT_ARCHIVED naming it", async () => {
    const id = await project();
    await archiveProject(id, { version: (await getProject(id)).version });
    const refused = await errorOf(
      addProjectQuoteLines(id, {
        lines: [
          { designId: approved, cartons: 1 },
          { designId: returned, cartons: 1 },
        ],
      }),
    );
    expect(refused).toMatchObject({ status: 409, code: "DESIGN_PROJECT_ARCHIVED" });
    expect(refused.details).toEqual({ designIds: [returned] });

    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 1 }] });
    expect(asked).toMatchObject({ created: true, request: { status: "OPEN", lineCount: 1 } });
  });

  it("in a closed project, a line kept on the request that is not approved refuses an add too", async () => {
    const id = await project();
    await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 2 }] });
    await archiveProject(id, { version: (await getProject(id)).version });
    const refused = await errorOf(
      addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 1 }] }),
    );
    expect(refused).toMatchObject({ code: "DESIGN_PROJECT_ARCHIVED" });
    expect(refused.details).toEqual({ designIds: [returned] });
  });
});

describe("quote-requests: the customer's edit", () => {
  it("replaces every line and the date with the version read, and moves the version", async () => {
    const id = await project();
    const asked = await addProjectQuoteLines(id, {
      lines: [
        { designId: approved, cartons: 10 },
        { designId: returned, cartons: 4 },
      ],
      desiredDeliveryDate: "2026-12-20",
    });
    const edited = await editProjectQuoteRequest(id, {
      lines: [{ designId: approved, cartons: 12, whenAlreadyAsked: "REPLACE" }],
      requestId: asked.request.id,
      version: asked.request.version,
    });
    expect(backend.post).toHaveBeenLastCalledWith(`/design-projects/${id}/quote-requests`, {
      lines: [{ designId: approved, cartons: 12, whenAlreadyAsked: "REPLACE" }],
      requestId: asked.request.id,
      version: asked.request.version,
    });
    expect(edited).toMatchObject({
      created: false,
      request: { id: asked.request.id, version: asked.request.version + 1, lineCount: 1 },
    });
    // The date left out is none: the edit replaces it too.
    expect(edited.request).not.toHaveProperty("desiredDeliveryDate");
  });

  it("refuses a stale version with 409 CONFLICT and changes nothing", async () => {
    const id = await project();
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    // Another tab adds a design: version 1.
    await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 3 }] });
    const stale = await errorOf(
      editProjectQuoteRequest(id, {
        lines: [{ designId: approved, cartons: 99 }],
        requestId: asked.request.id,
        version: asked.request.version,
      }),
    );
    expect(stale).toMatchObject({ status: 409, code: "CONFLICT" });
    const [now] = await listProjectQuoteRequests(id);
    expect(now).toMatchObject({ version: 1, lineCount: 2 });
    expect(now?.lines.find((l) => l.designId === approved)?.cartons).toBe(10);
  });

  it("answers 400 on requestId for a version sent without it", async () => {
    const id = await project();
    await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    const error = await errorOf(
      api.post(`/design-projects/${id}/quote-requests`, {
        lines: [{ designId: approved, cartons: 11 }],
        version: 0,
      }),
    );
    expect(error).toMatchObject({ status: 400, code: "VALIDATION_FAILED" });
    expect(error.fieldErrors).toEqual({ requestId: expect.any(String) });
  });

  it("withdraws the open request with lines: [] and its version: closed, with no outcome", async () => {
    const id = await project();
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    const withdrawn = await withdrawProjectQuoteRequest(id, {
      requestId: asked.request.id,
      version: asked.request.version,
    });
    expect(backend.post).toHaveBeenLastCalledWith(`/design-projects/${id}/quote-requests`, {
      lines: [],
      requestId: asked.request.id,
      version: asked.request.version,
    });
    // Closed as the BE closes it: what was asked stays on it.
    expect(withdrawn.request).toMatchObject({ status: "CLOSED", lineCount: 1, version: 1 });
    expect(withdrawn.request.closedOutcome ?? null).toBeNull();
    // A stale version withdraws nothing.
    const other = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 4 }] });
    await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 2 }] });
    expect(
      await errorOf(
        withdrawProjectQuoteRequest(id, {
          requestId: other.request.id,
          version: other.request.version,
        }),
      ),
    ).toMatchObject({ status: 409, code: "CONFLICT" });
    expect((await listProjectQuoteRequests(id))[0]).toMatchObject({ status: "OPEN", lineCount: 2 });
  });

  it("closes the request on an empty edit; editing it again is 409 DESIGN_QUOTE_REQUEST_CLOSED", async () => {
    const id = await project();
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    const emptied = await editProjectQuoteRequest(id, {
      lines: [],
      requestId: asked.request.id,
      version: asked.request.version,
    });
    expect(emptied.request).toMatchObject({ status: "CLOSED", version: 1, lineCount: 1 });
    expect(
      await errorOf(
        editProjectQuoteRequest(id, {
          lines: [{ designId: approved, cartons: 10 }],
          requestId: asked.request.id,
          version: 1,
        }),
      ),
    ).toMatchObject({ status: 409, code: "DESIGN_QUOTE_REQUEST_CLOSED" });
    // The next ask opens a new request, its version from 0 again.
    const next = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 1 }] });
    expect(next).toMatchObject({ created: true, request: { version: 0 } });
    expect(next.request.id).not.toBe(asked.request.id);
  });

  it("refuses an edit of a request Sales quoted with 409 QUOTE_REQUEST_ALREADY_QUOTED", async () => {
    const id = await project();
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    settle(await backend.store.simulateQuoteProjectRequest(asked.request.id));
    const [quoted] = await listProjectQuoteRequests(id);
    expect(quoted).toMatchObject({ status: "CLOSED", closedOutcome: "QUOTED" });
    expect(
      await errorOf(
        editProjectQuoteRequest(id, {
          lines: [{ designId: approved, cartons: 11 }],
          requestId: asked.request.id,
          version: quoted!.version,
        }),
      ),
    ).toMatchObject({ status: 409, code: "QUOTE_REQUEST_ALREADY_QUOTED" });
  });

  it("in a closed project keeps approved lines only (409 DESIGN_PROJECT_ARCHIVED names the others)", async () => {
    const id = await project();
    const asked = await addProjectQuoteLines(id, {
      lines: [
        { designId: approved, cartons: 10 },
        { designId: returned, cartons: 4 },
      ],
    });
    await archiveProject(id, { version: (await getProject(id)).version });
    const input = { requestId: asked.request.id, version: asked.request.version };
    const refused = await errorOf(
      editProjectQuoteRequest(id, { ...input, lines: asked.request.lines }),
    );
    expect(refused).toMatchObject({ code: "DESIGN_PROJECT_ARCHIVED" });
    expect(refused.details).toEqual({ designIds: [returned] });
    const kept = await editProjectQuoteRequest(id, {
      ...input,
      lines: [{ designId: approved, cartons: 10 }],
    });
    expect(kept.request).toMatchObject({ approvedCount: 1, lineCount: 1 });
  });
});
