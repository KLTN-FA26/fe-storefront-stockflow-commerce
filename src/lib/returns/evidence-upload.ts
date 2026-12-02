import { ApiError } from "@/lib/api/error";
import { isNetworkFailure, putToSignedUrl } from "@/lib/api/storage-client";

import {
  addMyReturnPhoto,
  attachMyEvidenceUpload,
  beginMyEvidenceUpload,
} from "./api";
import {
  RETURN_PHOTO_MAX_BYTES,
  RETURN_PHOTO_TYPES,
  type CustomerReturn,
  type UploadSlot,
} from "./schemas";

/** Bước đang chạy của một ảnh: băm → xin URL ký → tải lên kho → gắn vào yêu cầu. */
export type EvidenceStage = "hashing" | "signing" | "uploading" | "attaching";

/** Một ảnh không qua được một bước; `uploadId` còn giữ khi tệp đã lên kho, để chỉ gắn lại. */
export class EvidenceUploadError extends Error {
  readonly stage: EvidenceStage;
  readonly uploadId: string | null;
  /** What went wrong (an `ApiError`, a network error of the store, a `ZodError`). */
  readonly failure: unknown;

  constructor(stage: EvidenceStage, failure: unknown, uploadId: string | null) {
    super(failure instanceof Error ? failure.message : "Evidence upload failed");
    this.name = "EvidenceUploadError";
    this.stage = stage;
    this.failure = failure;
    this.uploadId = uploadId;
  }
}

/** Tệp bị từ chối trước khi gửi gì đi (loại, dung lượng) — lời giải thích đã là tiếng Việt. */
export type EvidenceRefusal = "type" | "size";

const JPEG_ALIASES: Readonly<Record<string, string>> = { "image/jpg": "image/jpeg" };
const TYPE_BY_EXTENSION: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Loại MIME tệp tự khai (`image/jpg` đọc là JPEG); theo đuôi tên khi trình duyệt không khai. BE vẫn
 * kiểm chữ ký byte đầu tệp (`ContentTypePolicy`), nên đổi đuôi một video không qua được.
 */
export function evidenceContentType(file: File): string {
  const declared = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (declared) return JPEG_ALIASES[declared] ?? declared;
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? "";
  return TYPE_BY_EXTENSION[extension] ?? "";
}

/** Kiểm như `FileCategory.RETURN_EVIDENCE`: JPEG / PNG / WebP, tối đa 15 MB. Null: nhận. */
export function refuseEvidence(file: File): EvidenceRefusal | null {
  if (!(RETURN_PHOTO_TYPES as readonly string[]).includes(evidenceContentType(file))) return "type";
  if (file.size <= 0 || file.size > RETURN_PHOTO_MAX_BYTES) return "size";
  return null;
}

function bytesOf(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable file"));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * SHA-256 hex chữ thường của tệp (`UploadSlotRequest.sha256`): URL ký chỉ nhận đúng các byte này.
 * `crypto.subtle` chỉ có trong secure context (HTTPS, localhost): ngoài đó hàm ném lỗi.
 */
export async function sha256Hex(file: Blob): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("crypto.subtle is unavailable outside a secure context");
  const digest = await subtle.digest("SHA-256", await bytesOf(file));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Đường multipart của chính BE cho cùng yêu cầu: khi không băm được hay không tới được kho. */
async function viaMultipart(
  returnId: string,
  file: File,
  onProgress: ((percent: number) => void) | undefined,
): Promise<CustomerReturn> {
  try {
    const kept = await addMyReturnPhoto(returnId, file);
    onProgress?.(100);
    return kept;
  } catch (error) {
    throw new EvidenceUploadError("uploading", error, null);
  }
}

/**
 * Gắn lại cùng `uploadId` có ích khi lỗi là tạm thời (mạng, 5xx, 409 "đang gắn"). Phiên tải đã hết
 * hạn (`NOT_FOUND`) hay kho chưa nhận đủ byte (`VALIDATION_FAILED`) thì phải xin URL mới.
 */
function attachWorthRetrying(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return !(error.code === "NOT_FOUND" || error.code === "VALIDATION_FAILED");
}

export interface UploadEvidenceOptions {
  /** Tệp đã lên kho ở lần trước nhưng chưa gắn được: thử gắn lại trước khi tải lại. */
  resumeUploadId?: string | null | undefined;
  onStage?: ((stage: EvidenceStage) => void) | undefined;
  onProgress?: ((percent: number) => void) | undefined;
  signal?: AbortSignal | undefined;
}

/**
 * Tải một ảnh vấn đề lên một yêu cầu đã mở, theo đường BE khuyên dùng (`/evidence/uploads` → PUT URL
 * ký → `/evidence {uploadId}`). URL ký chỉ sống trong hàm này: không vào state, log hay storage.
 * Không băm được (không có WebCrypto) hay không tới được kho đối tượng (mạng / CORS, không có phản
 * hồi HTTP): gửi qua đường multipart của chính BE cho cùng yêu cầu. Lỗi nào cũng thành
 * `EvidenceUploadError` kèm bước và `uploadId`.
 */
export async function uploadEvidencePhoto(
  returnId: string,
  file: File,
  { resumeUploadId, onStage, onProgress, signal }: UploadEvidenceOptions = {},
): Promise<CustomerReturn> {
  if (resumeUploadId) {
    onStage?.("attaching");
    try {
      return await attachMyEvidenceUpload(returnId, resumeUploadId);
    } catch (error) {
      if (attachWorthRetrying(error)) throw new EvidenceUploadError("attaching", error, resumeUploadId);
      // The upload is gone or incomplete at the store: start over with a new slot.
    }
  }

  onStage?.("hashing");
  const sha256 = await sha256Hex(file).catch(() => null);
  if (sha256 === null) {
    // No WebCrypto (a page opened over plain http on a LAN address): the signed upload needs the
    // digest, the multipart endpoint does not.
    onStage?.("uploading");
    return viaMultipart(returnId, file, onProgress);
  }

  onStage?.("signing");
  let slot: UploadSlot;
  try {
    slot = await beginMyEvidenceUpload(returnId, {
      fileName: file.name.slice(0, 255) || "photo",
      contentType: evidenceContentType(file),
      sizeBytes: file.size,
      sha256,
    });
  } catch (error) {
    throw new EvidenceUploadError("signing", error, null);
  }

  onStage?.("uploading");
  onProgress?.(0);
  try {
    await putToSignedUrl(slot, file, { onProgress, signal });
  } catch (error) {
    if (!isNetworkFailure(error)) throw new EvidenceUploadError("uploading", error, null);
    // The store was not reached at all (offline, or a bucket without CORS for this origin): the BE's
    // own multipart endpoint takes the same photo for the same return.
    return viaMultipart(returnId, file, onProgress);
  }

  onStage?.("attaching");
  try {
    return await attachMyEvidenceUpload(returnId, slot.uploadId);
  } catch (error) {
    throw new EvidenceUploadError("attaching", error, slot.uploadId);
  }
}
