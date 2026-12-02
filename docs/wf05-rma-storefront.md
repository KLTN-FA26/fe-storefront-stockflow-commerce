# WF-05 — Yêu cầu trả hàng (RMA) trên Storefront

Đối chiếu với BE `be-backoffice-stockflow-commerce@origin/develop` (875c9a333, 2026-12-03).

## Hợp đồng API dùng

| Bước | Endpoint | Ghi chú |
| --- | --- | --- |
| Đọc đơn | `GET /orders/me/{orderId}` | `shipments[].lines[]`: `orderLineId`, `sku`, `quantity`, `returnableQuantity`, `productName`, `variantName` |
| Mở yêu cầu | `POST /orders/{orderId}/returns` | `requestId` (idempotent), `shipmentId`, `reasonCode`, `description`, `requestedResolution: REFUND`, `lines[{orderLineId, quantity}]`. Không gửi `lateClaimReason` |
| Xin URL ký | `POST /returns/{id}/evidence/uploads` | `UploadSlotRequest {fileName, contentType, sizeBytes, sha256}` → `UploadSlot {uploadId, method, url, headers, expiresAt}` |
| Tải byte | `PUT {slot.url}` | Đúng `slot.headers` (trừ `content-length`), không bearer token, không log URL |
| Gắn ảnh | `POST /returns/{id}/evidence` `{uploadId}` | Gửi lại cùng `uploadId` → BE trả yêu cầu đã gắn |
| Dự phòng | `POST /returns/{id}/evidence` multipart `file` | Chỉ khi không băm được (không có WebCrypto) hoặc PUT không tới được kho (không có phản hồi HTTP) |
| Danh sách / chi tiết | `GET /returns/me?orderId=`, `GET /returns/me/{id}` | Chỉ dữ liệu khách được xem |

`ReturnRequested` được phát ngay khi mở yêu cầu (trước khi có ảnh). Sales không duyệt được khi chưa có ảnh
(`RETURN_EVIDENCE_REQUIRED`), nên yêu cầu thiếu ảnh không bị duyệt nhầm; khách thêm ảnh ở trang chi tiết
khi trạng thái còn `REQUESTED` / `AWAITING_RETURN`.

## Hạ tầng cần có cho upload ký

- Bucket S3/MinIO phải bật CORS cho origin của Storefront: method `PUT`, header `Content-Type`,
  `x-amz-checksum-sha256` (và các header `x-amz-*` khác BE ký). Chưa xác minh được trong phiên này.
- Thiếu CORS thì trình duyệt báo lỗi mạng → FE tự gửi qua multipart, nên tính năng vẫn chạy nhưng
  không có tiến độ thật.

## Video làm bằng chứng — chưa hỗ trợ

`FileCategory.RETURN_EVIDENCE` chỉ nhận `image/jpeg|png|webp`, ≤ 15 MB, và mỗi ảnh được dựng lại bản
hiển thị JPEG (`EVIDENCE_COPY`, bỏ metadata). Storefront từ chối video ngay khi chọn và nói rõ
"chưa nhận video". Không đổi đuôi tệp hay gửi sang endpoint khác.

Thay đổi tối thiểu để hỗ trợ video (tham khảo `FileCategory.PRINT_SAMPLE` và `ProductionSampleService`,
đã nhận `video/mp4|quicktime|webm` ≤ 100 MB qua upload ký):

1. **BE storage**: thêm loại `RETURN_EVIDENCE_VIDEO` (hoặc mở rộng `RETURN_EVIDENCE`) với MIME video và
   giới hạn dung lượng riêng; `ContentTypePolicy` đã kiểm chữ ký byte của MP4/MOV/WebM. Chỉ cho đi
   đường upload ký (multipart giới hạn thấp hơn).
2. **BE domain**: `ReturnEvidence` đã lưu `contentType`, `sizeBytes`; bỏ bước dựng bản JPEG cho video
   (`ImageDimensions` / `EVIDENCE_COPY` chỉ áp cho ảnh); quyết định video có tính vào `maxEvidence`
   hay hạn mức riêng; `RETURN_EVIDENCE_REQUIRED` có nhận video thay ảnh không (nghiệp vụ quyết).
3. **BE API**: `CustomerReturnResponse.Evidence` và `ReturnRequestResponse` thêm `contentType` (hoặc
   `kind`) để FE biết hiện `<video>`; link xem vẫn qua `download-url` ngắn hạn.
4. **Backoffice**: trình xem bằng chứng của Sales phát được video (thẻ `<video>` với link ký, không
   tải về mặc định), hiện thời lượng / dung lượng.
5. **Storefront**: mở `accept` và kiểm tra theo hợp đồng mới; giữ nguyên luồng slot → PUT → attach.
