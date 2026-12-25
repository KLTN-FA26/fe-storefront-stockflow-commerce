import { webcrypto } from "node:crypto";

import { AxiosError, type AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { storageClient } from "@/lib/api/storage-client";

import { describeEvidenceError, describeEvidenceRefusal, describeReturnError } from "../errors";
import {
  EvidenceUploadError,
  evidenceContentType,
  refuseEvidence,
  sha256Hex,
  uploadEvidencePhoto,
} from "../evidence-upload";
import { uploadSlotDtoSchema } from "../schemas";
import { beReturn, RETURN_ID } from "./fixtures";

const UPLOAD_ID = "a91d0000-0000-4000-8000-000000000001";
const NEW_UPLOAD_ID = "a91d0000-0000-4000-8000-000000000002";
const slot = (uploadId = UPLOAD_ID) => ({
  uploadId,
  method: "PUT",
  url: "https://store.example.test/incoming/x?X-Amz-Signature=sig",
  headers: { "Content-Type": "image/png", "Content-Length": "3" },
  expiresAt: "2026-12-03T10:15:00Z",
});
const photo = () => new File(["abc"], "loi.png", { type: "image/png" });
const stored = { status: 200 } as AxiosResponse;

beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("evidence files (BE FileCategory.RETURN_EVIDENCE)", () => {
  it("takes JPEG, PNG and WebP up to 15 MB, and reads image/jpg as JPEG", () => {
    expect(refuseEvidence(new File(["x"], "a.jpg", { type: "image/jpg" }))).toBeNull();
    expect(evidenceContentType(new File(["x"], "a.webp"))).toBe("image/webp");
    expect(refuseEvidence(new File(["x"], "a.gif", { type: "image/gif" }))).toBe("type");
    expect(refuseEvidence(new File([], "empty.png", { type: "image/png" }))).toBe("size");
    const big = new File(["x"], "big.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 15 * 1024 * 1024 + 1 });
    expect(refuseEvidence(big)).toBe("size");
  });

  it("says plainly that a video is not taken yet", () => {
    expect(
      describeEvidenceRefusal(new File(["x"], "clip.mov", { type: "video/quicktime" })),
    ).toMatch(/chưa nhận video/);
  });

  it("hashes the bytes as the BE checks them (lower-case hex SHA-256)", async () => {
    expect(await sha256Hex(new File(["abc"], "a.png"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("parses the BE UploadSlot", () => {
    expect(uploadSlotDtoSchema.parse(slot())).toMatchObject({ uploadId: UPLOAD_ID, method: "PUT" });
  });
});

describe("uploadEvidencePhoto (slot → signed PUT → attach)", () => {
  it("declares the file, PUTs it without the app's token, then attaches the uploadId", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockImplementation(async (url: string) =>
        url.endsWith("/evidence/uploads") ? { data: slot() } : { data: beReturn() },
      );
    const put = vi.spyOn(storageClient, "request").mockResolvedValue(stored);

    const kept = await uploadEvidencePhoto(RETURN_ID, photo());

    expect(kept.id).toBe(RETURN_ID);
    expect(post.mock.calls[0]).toEqual([
      `/returns/${RETURN_ID}/evidence/uploads`,
      {
        fileName: "loi.png",
        contentType: "image/png",
        sizeBytes: 3,
        sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    ]);
    expect(post.mock.calls[1]).toEqual([`/returns/${RETURN_ID}/evidence`, { uploadId: UPLOAD_ID }]);
    // Content-Length is the browser's own to set; nothing else is added to the signed headers.
    expect(put.mock.calls[0]![0].headers).toEqual({ "Content-Type": "image/png" });
  });

  it("keeps the uploadId when only the attach failed, and the retry only attaches", async () => {
    vi.spyOn(api, "post").mockImplementation(async (url: string) => {
      if (url.endsWith("/evidence/uploads")) return { data: slot() };
      throw new ApiError(503, "SERVICE_UNAVAILABLE", "busy");
    });
    vi.spyOn(storageClient, "request").mockResolvedValue(stored);
    const failure = await uploadEvidencePhoto(RETURN_ID, photo()).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(EvidenceUploadError);
    expect(failure).toMatchObject({ stage: "attaching", uploadId: UPLOAD_ID });

    vi.restoreAllMocks();
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: beReturn() });
    const put = vi.spyOn(storageClient, "request");
    await uploadEvidencePhoto(RETURN_ID, photo(), { resumeUploadId: UPLOAD_ID });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]).toEqual([`/returns/${RETURN_ID}/evidence`, { uploadId: UPLOAD_ID }]);
    expect(put).not.toHaveBeenCalled();
  });

  it("starts over with a new slot when the upload expired at the store", async () => {
    const post = vi.spyOn(api, "post").mockImplementation(async (url: string, body: unknown) => {
      if (url.endsWith("/evidence/uploads")) return { data: slot(NEW_UPLOAD_ID) };
      if ((body as { uploadId: string }).uploadId === UPLOAD_ID)
        throw new ApiError(404, "NOT_FOUND", "No upload");
      return { data: beReturn() };
    });
    vi.spyOn(storageClient, "request").mockResolvedValue(stored);

    await uploadEvidencePhoto(RETURN_ID, photo(), { resumeUploadId: UPLOAD_ID });
    expect(post.mock.calls.at(-1)).toEqual([
      `/returns/${RETURN_ID}/evidence`,
      { uploadId: NEW_UPLOAD_ID },
    ]);
  });

  it("sends the photo through the BE's multipart endpoint when the store cannot be reached", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockImplementation(async (url: string, body: unknown) =>
        url.endsWith("/evidence/uploads")
          ? { data: slot() }
          : { data: beReturn(), sentForm: body instanceof FormData },
      );
    vi.spyOn(storageClient, "request").mockRejectedValue(
      new AxiosError("Network Error", "ERR_NETWORK"),
    );

    await uploadEvidencePhoto(RETURN_ID, photo());
    const last = post.mock.calls.at(-1)!;
    expect(last[0]).toBe(`/returns/${RETURN_ID}/evidence`);
    expect(last[1]).toBeInstanceOf(FormData);
  });

  it("reports a store refusal (an HTTP answer) as an upload failure, without a uploadId", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: slot() });
    vi.spyOn(storageClient, "request").mockRejectedValue(
      new AxiosError("Forbidden", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 403,
      } as AxiosResponse),
    );
    const failure = await uploadEvidencePhoto(RETURN_ID, photo()).catch((error: unknown) => error);
    expect(failure).toMatchObject({ stage: "uploading", uploadId: null });
    expect(describeEvidenceError(failure)).toMatch(/Chưa tải được ảnh lên/);
  });

  it("explains a BE refusal of the slot by its code", async () => {
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "RETURN_EVIDENCE_LIMIT_REACHED", "full"),
    );
    const failure = await uploadEvidencePhoto(RETURN_ID, photo()).catch((error: unknown) => error);
    expect(failure).toMatchObject({ stage: "signing" });
    expect(describeEvidenceError(failure)).toMatch(/đủ số ảnh tối đa/);
  });
});

describe("return error words (BE ErrorCode)", () => {
  it.each([
    "RETURN_WINDOW_CLOSED",
    "RETURN_ORDER_NOT_RETURNABLE",
    "RETURN_ORDER_NOT_DELIVERED",
    "RETURN_CUSTOMER_NOT_ACTIVE",
    "RETURN_SHIPMENT_REQUIRED",
    "RETURN_SHIPMENT_NOT_DELIVERED",
    "RETURN_SHIPMENT_NOT_RETURNABLE",
    "RETURN_QUANTITY_EXCEEDED",
    "RETURN_LINE_ALREADY_OPEN",
    "RETURN_CUSTOM_ITEM_NOT_DEFECTIVE",
    "RETURN_REASON_NOT_ACCEPTED",
    "RETURN_EVIDENCE_REQUIRED",
    "RETURN_EVIDENCE_LIMIT_REACHED",
    "RETURN_INVALID_TRANSITION",
    "IDEMPOTENCY_KEY_REUSED",
  ])("has its own Vietnamese text for %s", (code) => {
    const text = describeReturnError(new ApiError(409, code, "English developer text"));
    expect(text).not.toMatch(/English developer text|Không thực hiện được yêu cầu/);
  });
});
