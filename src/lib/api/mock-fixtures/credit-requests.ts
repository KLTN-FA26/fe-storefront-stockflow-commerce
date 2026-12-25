/**
 * The demo customer's credit requests (BE CreditRequestController, PR #490; kltn-docs 15 §4.3): the approved one behind
 * today's 150.000.000 đ limit and an older one refused with its reason, so the account page and a request's detail load
 * (UX round 3, K16). A new request is SUBMITTED, one open at a time (409 CREDIT_REQUEST_ALREADY_OPEN); the customer
 * withdraws only an open one (409 CREDIT_REQUEST_INVALID_TRANSITION); a stale version is 409 OPTIMISTIC_LOCK.
 */
import type { MockResult } from "./orders";

interface MockCreditFile {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface MockCreditRequest {
  id: string;
  customerId: string;
  source: "PORTAL" | "SALES";
  status: "SUBMITTED" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "WITHDRAWN";
  requestedLimit: number;
  requestedTermDays: number;
  currency: "VND";
  reason?: string;
  submittedAt: string;
  approvedLimit?: number;
  approvedTermDays?: number;
  decidedAt?: string;
  decisionNote?: string;
  version: number;
  files: MockCreditFile[];
}

/** A document the customer attaches, as the multipart part reads. */
export interface MockCreditUpload {
  name: string;
  type: string;
  size: number;
}

const OPEN: ReadonlySet<string> = new Set(["SUBMITTED", "PENDING_APPROVAL"]);
const id = (n: number) => `5a1e8800-0000-4000-8000-${String(n).padStart(12, "0")}`;
const fileId = (n: number) => `5a1e8900-0000-4000-8000-${String(n).padStart(12, "0")}`;

const ok = (data: unknown): MockResult => ({
  status: 200,
  data: { success: true, data, timestamp: new Date().toISOString() },
});
const fail = (status: number, errorCode: string, message: string): MockResult => ({
  status,
  data: { success: false, errorCode, message, timestamp: new Date().toISOString() },
});

export function seedMockCreditRequests(customerId: string): MockCreditRequest[] {
  return [
    {
      id: id(2),
      customerId,
      source: "PORTAL",
      status: "APPROVED",
      requestedLimit: 200_000_000,
      requestedTermDays: 30,
      currency: "VND",
      reason: "Đặt ly in logo hằng tháng cho chuỗi quán, muốn trả sau khi nhận hàng.",
      submittedAt: "2026-10-02T03:00:00Z",
      approvedLimit: 150_000_000,
      approvedTermDays: 30,
      decidedAt: "2026-10-05T08:00:00Z",
      decisionNote: "Cấp 150.000.000 đ trước, xem lại sau 3 tháng mua hàng.",
      version: 3,
      files: [
        {
          id: fileId(1),
          fileName: "giay-phep-kinh-doanh.pdf",
          contentType: "application/pdf",
          sizeBytes: 420_000,
          uploadedAt: "2026-10-02T03:05:00Z",
        },
      ],
    },
    {
      id: id(1),
      customerId,
      source: "PORTAL",
      status: "REJECTED",
      requestedLimit: 300_000_000,
      requestedTermDays: 45,
      currency: "VND",
      submittedAt: "2026-09-12T03:00:00Z",
      decidedAt: "2026-09-15T08:00:00Z",
      decisionNote: "Chưa đủ lịch sử mua hàng; vui lòng gửi lại sau đơn đầu tiên.",
      version: 2,
      files: [],
    },
  ];
}

const int = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
};

const field = (body: unknown, key: string): unknown =>
  typeof body === "object" && body !== null ? Reflect.get(body, key) : undefined;

export function createMockCreditRequestBook(
  customerId: string,
  requests: MockCreditRequest[] = seedMockCreditRequests(customerId),
  now: () => Date = () => new Date(),
) {
  let seq = 100;
  const mine = () =>
    requests
      .filter((r) => r.customerId === customerId)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const find = (requestId: string) => mine().find((r) => r.id === requestId);
  const missing = () => fail(404, "CREDIT_REQUEST_NOT_FOUND", "Không tìm thấy đề nghị tín dụng.");
  const closed = () =>
    fail(409, "CREDIT_REQUEST_INVALID_TRANSITION", "Đề nghị này đã được xử lý xong.");

  return {
    /** GET /credit-requests/mine — newest first. */
    page(query: Record<string, unknown>): MockResult {
      const page = int(query.page, 0);
      const size = Math.max(int(query.size, 10), 1);
      const all = mine();
      const totalPages = Math.ceil(all.length / size);
      return ok({
        items: all.slice(page * size, (page + 1) * size),
        page,
        size,
        totalElements: all.length,
        totalPages,
        hasNext: page + 1 < totalPages,
        hasPrevious: page > 0,
      });
    },
    /** GET /credit-requests/{id}: another customer's is a 404. */
    get(requestId: string): MockResult {
      const found = find(requestId);
      return found ? ok(found) : missing();
    },
    /** POST /credit-requests */
    submit(body: unknown): MockResult {
      const limit = field(body, "requestedLimit");
      const days = field(body, "requestedTermDays");
      const reason = field(body, "reason");
      if (typeof limit !== "number" || limit <= 0 || typeof days !== "number" || days < 0)
        return fail(400, "VALIDATION_FAILED", "requestedLimit and requestedTermDays are required");
      if (mine().some((r) => OPEN.has(r.status)))
        return fail(
          409,
          "CREDIT_REQUEST_ALREADY_OPEN",
          "Quý khách đang có một đề nghị chưa xử lý xong.",
        );
      const created: MockCreditRequest = {
        id: id(++seq),
        customerId,
        source: "PORTAL",
        status: "SUBMITTED",
        requestedLimit: limit,
        requestedTermDays: days,
        currency: "VND",
        ...(typeof reason === "string" && reason.trim() ? { reason: reason.trim() } : {}),
        submittedAt: now().toISOString(),
        version: 0,
        files: [],
      };
      requests.push(created);
      return ok(created);
    },
    /** POST /credit-requests/{id}/withdrawal */
    withdraw(requestId: string, body: unknown): MockResult {
      const found = find(requestId);
      if (!found) return missing();
      if (field(body, "version") !== found.version)
        return fail(409, "OPTIMISTIC_LOCK", "Đề nghị vừa thay đổi, vui lòng tải lại.");
      if (!OPEN.has(found.status)) return closed();
      found.status = "WITHDRAWN";
      found.decidedAt = now().toISOString();
      found.version += 1;
      return ok(found);
    },
    /**
     * POST /credit-requests/{id}/files as the FE sends it (multipart `file`). ASSUMPTION (UX round 3): the BE takes a
     * document in two JSON steps (`/files/uploads`, then `/files`); the mock keeps the FE's one-step call.
     */
    attach(requestId: string, upload: MockCreditUpload | null): MockResult {
      const found = find(requestId);
      if (!found) return missing();
      if (!upload) return fail(400, "VALIDATION_FAILED", "file is required");
      if (!OPEN.has(found.status)) return closed();
      const added: MockCreditFile = {
        id: fileId(++seq),
        fileName: upload.name,
        contentType: upload.type || "application/octet-stream",
        sizeBytes: upload.size,
        uploadedAt: now().toISOString(),
      };
      found.files.push(added);
      return ok(added);
    },
    /** GET /credit-requests/{id}/files/{fileId}/download-url */
    fileLink(requestId: string, wanted: string): MockResult {
      const found = find(requestId);
      if (!found?.files.some((f) => f.id === wanted)) return missing();
      return ok({ url: "/stockflowcommerce-icon.svg" });
    },
  };
}

export type MockCreditRequestBook = ReturnType<typeof createMockCreditRequestBook>;
