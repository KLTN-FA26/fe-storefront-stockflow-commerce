# Nguồn của nội dung các trang công khai

Mỗi câu nêu quy tắc, con số, thời hạn hay ai chịu phí trên các trang công khai đều có một dòng ở đây. Câu được rút gọn.

**Ký hiệu nguồn**

- `J/…` = back end `src/main/java/com/stockflow/…`; `R/…` = `src/main/resources/…`; `M/…` = `src/main/resources/db/migration/…`.
  Đọc trên `origin/develop` ngày 22/12/2026.
- `vi:N` = `R/i18n/messages_vi.properties`, dòng N. Đây là điều khoản in sẵn trên hợp đồng.
- `yml:N` = `R/application.yml`, dòng N.
- `kd NN:N` = kltn-docs `docs/…/NN-*/README.md` trên `origin/develop`, đọc bằng `git -C D:/01_Study/FPT/KLTN/docs show origin/develop:<path>`.
- `SF …` = storefront này. `KH` = kế hoạch của chủ dự án, `rescope-handoff/plans/ban-hang-2026-12-21/SO-DO-TRANG.md`.

Code và tài liệu khác nhau thì **theo code**. Các chỗ khác nhau nằm ở mục cuối.

Các con số mặc định nằm ở `src/content/facts.ts`, mỗi số kèm nguồn. Hồ sơ bên bán, cách in, số lượng tối thiểu, thời gian in và loại hàng nhận in **không viết vào trang**. Các trang đọc chúng từ back end (`features/site-info`: `GET /public/seller`, `GET /public/print-facts`, HOP-DONG-API-B §B7): trường nào trống thì ẩn dòng đó; đang tải và gọi lỗi đều có một dòng báo, tiêu đề và neo của mục luôn còn.

## Dùng chung

| Câu                                                                                             | Nguồn                                                                                                            |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Chỉ bán cho doanh nghiệp, không có giỏ hàng; đi từ báo giá sang hợp đồng                        | CLAUDE.md BE §0, §4 "There is no cart"; ADR-0010                                                                 |
| Tài khoản do Sale mở; không có tự đăng ký                                                       | `J/customer/internal/domain/Lead.java:20` (quản lý giao việc, Sale chuyển thành khách); SF `features/lead`       |
| Sáu loại hàng: ly giấy trắng, ly kraft, ly PET, ly PP, túi kraft nâu, túi kraft trắng           | `M/V20270410000200…:64-82` (ma trận loại hàng); `M/V20270421000100:1-13`                                         |
| Chat: thứ Hai–thứ Bảy, 08:00–17:30; trả lời đầu trong 15 phút; giải quyết trong 2 ngày làm việc | yml:554-563                                                                                                      |
| Hàng về kho theo thùng; kho giữ và xuất nguyên thùng                                            | CLAUDE.md BE §4 "whole sealed LPN cartons only"; kd 07 BR-03                                                     |
| In tại xưởng của công ty (chủ dự án chốt: các xưởng in là của công ty)                          | `J/order/internal/domain/Producer.java:18-19`; kd glossary:81                                                    |
| Bốn cách in: tên, số màu, mực trắng, số lượng tối thiểu, số ngày, loại hàng in được             | `GET /public/print-facts`, dữ liệu gốc ở migration `V20270421000100`, `V20270421000200`                          |
| Mô tả in lên ly đã thành hình hay in lên phôi phẳng; nền giấy, kraft, nhựa lên màu thế nào      | ghi chú cách in và chất liệu trong hai migration trên; phần còn lại là kiến thức ngành in, cần chủ dự án đọc lại |
| Nhãn thùng ghi mã hàng, tên hàng, số lượng, mã thùng                                            | vi:1491                                                                                                          |

## /gioi-thieu

Dựng từ các dòng "Dùng chung". Khối pháp nhân lấy từ back end (`stockflow.seller.*`, yml:757-777).

## /san-pham

| Câu                                                                                           | Nguồn                                                                                           |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Đặt theo thùng; đơn giá theo cái                                                              | `J/order/internal/domain/QuoteLine.java` (cartons × units_per_carton); CLAUDE.md BE §4          |
| Số thùng tối thiểu theo bậc giá thấp nhất của mẫu                                             | `QuoteLine.java:329-337`                                                                        |
| VAT theo từng dòng                                                                            | `QuoteLine.java:62,146-150`                                                                     |
| Giá đã gồm vận chuyển; báo giá không có dòng phí vận chuyển                                   | `J/order/internal/domain/Quote.java:487-505,554-596,969-978`; `M/V20270421002000:1-21`; vi:1499 |
| Có thể có phí bản in và phụ phí theo thùng, mỗi khoản một dòng (soát A11: không có phí khuôn) | `FeeKind` chỉ có `PLATE_FEE`, `CARTON_SURCHARGE`; SF `features/quote/quote-fees.ts`             |

## /chat-lieu

| Câu                                                                                                | Nguồn                                                                                                |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Loại hàng nhận in và cách in được của từng loại                                                    | đọc từ back end (`/public/print-facts`: `productTypes`, `methods[].offers`); B7b không trả chất liệu |
| Nền trắng: phần trắng là màu chất liệu; nhựa trong: trắng là một màu mực, cần cách in có mực trắng | `J/design/.../LayoutPreflight.java:46-66` (white ink); `M/V20270410000200:25-28` (cột `white_ink`)   |
| Nền kraft: màu sáng khó lên, công cụ cảnh báo                                                      | `M/V20270421000100:54-61` (customer_note)                                                            |

## /phuong-phap-in

Bảng so sánh (số màu, mực trắng, ghi chú của cách in; B7b không trả nét, cỡ chữ hay kiểu tông màu), số lượng nên đặt, thời gian in và ma trận loại hàng × cách in đều **đọc từ back end**. Nguồn: `M/V20270410000200:20-39,64-82` và `M/V20270415000100:1-37`; admin sửa được (`PrintMethodController.java:50,88,104,143,152`).

| Câu                                                                             | Nguồn                                                                        |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Số lượng chỉ để tham khảo: không từ chối đơn ít hơn, ngày giao không tính từ đó | `M/V20270415000100:1-37` ("shown only")                                      |
| Khách chọn cách in và bố cục; người duyệt chỉ gợi ý khi trả về                  | CLAUDE.md BE "Print methods" (`design_decision.suggested_print_method_code`) |
| Công cụ đếm màu, báo vượt số màu hoặc thiếu mực trắng                           | `LayoutPreflight.java:46-66`                                                 |

## /huong-dan-thiet-ke

| Câu                                                                                                              | Nguồn                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Ảnh PNG/JPEG/WebP; tệp gốc AI/PDF/EPS/SVG/CDR; 50 MB mỗi tệp                                                     | `J/common/storage/FileCategory.java:44-49,160-164`                                                     |
| Tối đa 20 tệp gốc mỗi thiết kế                                                                                   | `DesignSourceFileService.java` `MAX_SOURCE_FILES` (≈ dòng 64); `ConfirmedSourceFile.java:4-12`         |
| Độ phân giải tối thiểu của khuôn, mặc định 300 DPI                                                               | `M/V20261111000000__baseline.sql:8903-8927`                                                            |
| Kiểm định dạng theo nội dung, dung lượng, quét mã độc                                                            | `UploadInspection.java:23-27,58`                                                                       |
| Chỉ lỗi mức BLOCK chặn gửi duyệt; các lỗi được liệt kê                                                           | `LayoutPreflight.java:25-27,46-66`                                                                     |
| Chuyển sắc, trong suốt: chặn hoặc cần kiểm, tuỳ cách in; trên đường nối: chặn, chỉ chồng mép: ghi chú (soát A12) | `LayoutPreflight.java:~50-62` (TONE / TRANSPARENCY theo cách in, ON_SEAM BLOCK / NOTE)                 |
| Chữ nhỏ, nét mảnh, sát mép: chỉ nhắc                                                                             | `LayoutPreflight.java:46-66` (REVIEW / NOTE)                                                           |
| Sale xem trước, điều phối sản xuất duyệt; trả về kèm lý do                                                       | `DesignStatus.java:9-14`; `DesignSalesReviewController.java:99,112`; `DesignReviewController.java:122` |
| Hình xem trước chỉ để tham khảo; màu in khác màn hình                                                            | SF `cup-demo.tsx:132`, `color-disclaimer.ts:7`                                                         |
| Chênh màu nhẹ không bị coi là sai hợp đồng                                                                       | vi:1487                                                                                                |
| Khách chịu trách nhiệm về nội dung và sở hữu trí tuệ                                                             | vi:1488                                                                                                |

## /mau-in-thu

| Câu                                                                                                     | Nguồn                                                                                                                              |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Xưởng in mẫu; điều phối sản xuất tải ảnh, video theo mặt hàng; ghi ngày nếu gửi mẫu thật                | `ProductionSampleService.java:62-80`                                                                                               |
| Duyệt, hoặc yêu cầu in lại kèm ghi chú tối đa 500 ký tự; trả lời từng mặt hàng hoặc cả vòng             | `CustomerProductionSampleController.java:72-73`; `ProductionSampleService.java:62-80`                                              |
| Thường chỉ in hàng loạt sau khi mọi mặt hàng đã duyệt; điều phối có thể bỏ bước mẫu kèm lý do (soát A3) | `ProductionSampleService.java:62-80`; `ProductionOrder.java:119,190-191`; `ProductionOrderService.java:335` (in lại không xin mẫu) |
| Mặc định 2 vòng miễn phí; Sale đổi được                                                                 | yml:857-858                                                                                                                        |
| In lại vì xưởng sai thì không tính; vì khách đổi thì có tính                                            | `ReprintReason.java:1-20`                                                                                                          |
| Hết vòng miễn phí: hai bên thoả thuận chi phí                                                           | vi:1485                                                                                                                            |
| Nhắc sau 2 ngày, chuông + email, tối đa 1 lần/ngày/vòng                                                 | yml:910-914                                                                                                                        |
| Mẫu đã duyệt là căn cứ nghiệm thu chất lượng                                                            | vi:1484                                                                                                                            |

## /quy-trinh-dat-hang

| Câu                                                                                                                                                                                                                                              | Nguồn                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Quản lý kinh doanh giao lead cho Sale                                                                                                                                                                                                            | `Lead.java:20`                                                                                     |
| Báo giá lập từ yêu cầu có hiệu lực 14 ngày, trừ khi Sale đổi                                                                                                                                                                                     | yml:851-853                                                                                        |
| Gửi hợp đồng; mặc định ký trong 7 ngày; quá hạn không tự huỷ                                                                                                                                                                                     | yml:870-872                                                                                        |
| Mã ký qua email sống 10 phút                                                                                                                                                                                                                     | yml:891                                                                                            |
| Hoặc tải lên bản đã ký; khách ký trước, công ty ký sau                                                                                                                                                                                           | `CustomerSalesContractController.java:151-155,167-171`; `SalesContractStatus.java:4,18`            |
| Khoản thanh toán khi ký: mặc định 3 ngày; trả đủ là điều kiện để xác nhận                                                                                                                                                                        | `DefaultPaymentSchedule.java:13-28`; CLAUDE.md BE §4 (PENDING_PAYMENT → CONFIRMED)                 |
| Hàng về kho được giữ cho đơn                                                                                                                                                                                                                     | CLAUDE.md BE §4 "Holding an order's stock"                                                         |
| Khoản trước giao: chưa trả thì hàng của đợt giao đó chưa đi                                                                                                                                                                                      | `HandoverBlocks.java:11-14,30-38`                                                                  |
| Hoá đơn sau mỗi lần giao thành công, theo số lượng thực giao                                                                                                                                                                                     | `EInvoice.java:23,38-39`; vi:1510                                                                  |
| Nhắc khoản sau giao: 3 ngày trước và đúng ngày                                                                                                                                                                                                   | `InstallmentReminderRule.java:14-32`                                                               |
| Trang xác minh: quét mã QR trên trang chứng thực (soát A1: SF không có ô nhập mã; QR chỉ có khi đặt `CONTRACT_VERIFICATION_BASE_URL`, yml ~886); hiện số HĐ, tên hai công ty, trạng thái, ngày ký, mã băm; không có số tiền; tải tệp lên để kiểm | `ContractVerificationController.java:20-27,50-61`; vi:3105-3108; SF `app/xac-minh-hop-dong/[code]` |
| Tiêu đề "Quy trình đặt in" (soát D9: mọi link gọi như vậy)                                                                                                                                                                                       | SF `constants/site-pages.ts`                                                                       |

## /thanh-toan

| Câu                                                                                                                                                          | Nguồn                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Chỉ chuyển khoản; không thu khi giao (không COD)                                                                                                             | `PaymentReceipt.java:52,61` (chỉ BANK, OFFSET); CLAUDE.md BE §0      |
| Ba mốc: khi ký / trước giao / sau giao; tổng các khoản = giá trị đơn đã gồm VAT                                                                              | `ContractTerms.java:327-379`                                         |
| Sau giao chỉ dùng được khi có hạn mức công nợ, hoặc kế toán duyệt riêng hợp đồng đó (soát B)                                                                 | vi:1509; CLAUDE.md BE §4 (credit check, `contract_credit_review`)    |
| Nội dung chuyển khoản = số HĐ + mã khoản; khớp đúng một khoản thì ghi tự động, không thì kế toán đối chiếu                                                   | `Installment.java:661-679`; yml:733-737; CLAUDE.md BE "SePay"        |
| Phí chuyển tiền do khách chịu; thanh toán bằng VND                                                                                                           | vi:1505-1507                                                         |
| Đề nghị hạn mức: Sale ghi ý kiến, kế toán duyệt/từ chối kèm lý do; không vượt mức xin; rút lại được                                                          | `CreditRequest.java:12-20,167`                                       |
| Nhắc: −3 ngày, đúng ngày, trễ 1 và trễ 7 ngày                                                                                                                | `InstallmentReminderRule.java:14-32`                                 |
| Chậm trả: có quyền ngừng giao và đòi lãi                                                                                                                     | vi:1517, vi:1523                                                     |
| Phí huỷ, phụ phí đổi địa chỉ, phí giao lại là khoản riêng, đến hạn sau 3 ngày                                                                                | `Installment.java:246` (xem chỗ khác nhau 5)                         |
| Một hoá đơn mỗi lần giao; ngày hoá đơn thường là ngày giao, phát hành muộn thì mang ngày phát hành (soát A10); gửi email; không huỷ, chỉ điều chỉnh/thay thế | `EInvoice.java:23-27,38-39,49-51` (ISSUED_LATE); yml:403-407         |
| Hoàn: chuyển khoản hoặc giữ làm khoản trừ; không chọn thì hoàn                                                                                               | `CustomerPayable.java:1-40`; CLAUDE.md BE P8 "Payables"              |
| Hoàn về tài khoản ngân hàng trong hồ sơ; không vượt số còn phải hoàn                                                                                         | `RefundRecord.java:13-35`; `RefundService.java:118,144`; kd 18:62-80 |

## /huy-don

| Câu                                                                                                                                    | Nguồn                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Khách không tự huỷ, chỉ gửi yêu cầu, Sale xử lý (soát B); lý do: theo yêu cầu, đặt trùng, khác (phải ghi chú); mỗi đơn một yêu cầu chờ | `OrderStatus.java:217-224`; `OrderServiceImpl.java:408-442`; vi:580-587 |
| Trước in hàng loạt: hoàn toàn bộ, không phí                                                                                            | `Order.java:1326-1335`; vi:1508                                         |
| In hàng loạt bắt đầu khi lệnh in đầu tiên sang In Production (soát A4: bỏ vế "sau khi mẫu đã duyệt")                                   | `Order.java:3509-3524`; `ProductionOrder.java:749`                      |
| Sau đó: chỉ khi công ty đồng ý; phí theo % số đã nhận hoặc số cụ thể, không vượt giá trị HĐ                                            | `Order.java:1322-1325`; vi:1508                                         |
| Không huỷ khi xe đầu tiên đã nhận hàng                                                                                                 | `Order.java:3394-3396,3562-3568`; vi:3119                               |
| Nút yêu cầu ẩn khi đơn đã đóng gói xong                                                                                                | `CustomerOrdersService.java:448-459`                                    |
| Phí trừ vào số đã trả, thừa thì hoàn, thiếu thành khoản phí đến hạn sau 3 ngày                                                         | `OrderSettlement.java:23-28`; `Installment.java:246`                    |
| Huỷ trước ký: HĐ huỷ theo; sau ký: HĐ thanh lý khi đã quyết toán                                                                       | `OrderServiceImpl.java:462-470`                                         |

## /giao-hang

| Câu                                                                                                                                                                 | Nguồn                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Xe và tài xế của công ty, nguyên chuyến, theo đợt; không qua đơn vị chuyển phát                                                                                     | `DispatchLoad.java:17-35`; CLAUDE.md BE §0                                                                                    |
| Hợp đồng ghi địa điểm, người nhận, khoảng thời gian giao từng đợt                                                                                                   | vi:1493-1494                                                                                                                  |
| Giá đã gồm vận chuyển                                                                                                                                               | vi:1499; `Quote.java:969-978`                                                                                                 |
| Trang đơn hiện từng chuyến: mã, biển số, kết quả; giờ rời kho, tới nơi chỉ khi tài xế bấm bước đó (soát B)                                                          | `OrderShippingTracking.java:37-40,73-80`; SF `order-vehicle-item.tsx:50-61`                                                   |
| Điều kiện lên xe: khoản khi ký và khoản trước giao đã trả; Sale chỉ miễn được khoản trước giao của chính đợt giao đó, kèm lý do; khoản nợ giữ nguyên (soát A5)      | `HandoverBlocks.java:11-14,30-38`; `HandoverGrant.java:4-15`; `Order.java:1475-1483`                                          |
| Chứng từ theo xe: phiếu xuất kho, biên bản bàn giao vận chuyển, biên bản giao nhận                                                                                  | `DocumentPackService.java:36-38`                                                                                              |
| Kiểm khi nhận, ghi thiếu lên biên bản                                                                                                                               | vi:1496                                                                                                                       |
| Rủi ro và quyền sở hữu chuyển khi ký biên bản; biên bản là căn cứ hoá đơn                                                                                           | vi:1495, vi:1497                                                                                                              |
| Lưu kho miễn phí đến hết khoảng thời gian giao; quá hạn thì thoả thuận bằng phụ lục                                                                                 | vi:1501                                                                                                                       |
| Đổi địa chỉ qua Sale, có hiệu lực ngay, ghi phụ lục; phụ phí do kế toán ghi, đến hạn sau 3 ngày, lên hoá đơn kế tiếp                                                | `ShippingAddressController.java:66-90`; `Installment.java:246`; CLAUDE.md BE "address-change surcharge" (xem chỗ khác nhau 4) |
| Không đổi khi HĐ đang chờ ký và khi xe đầu tiên đã nhận hàng                                                                                                        | `Order.java:1128-1132,188-190`                                                                                                |
| Giao không thành: Sale ghi lỗi bên nào và chọn một trong năm hướng; giao lại cần hàng về kho trước; giữ hàng và chấm dứt chỉ khi không do lỗi của công ty (soát A7) | `DeliveryFailureDecision.java:15-24,40-51,173-186`                                                                            |
| Giao lại do lỗi của khách và HĐ có điều khoản: kế toán ghi một khoản phí giao lại; chấm dứt không thu phí chở về (soát A6)                                          | vi:1502; `DeliveryFailureDecision.java:15-24,92,118-121`                                                                      |
| 7 ngày trả lời; quá hạn có quyền thông báo chấm dứt                                                                                                                 | yml:865-869; vi:1502; CLAUDE.md BE P7a (NOTICE sau `reply_due_on`)                                                            |
| Chấm dứt chỉ khi lỗi do khách                                                                                                                                       | `DeliveryFailureDecision.java:69`; CLAUDE.md BE P7a                                                                           |
| Giao không thành không làm đơn bị giữ                                                                                                                               | `Order.java:2063,2142`                                                                                                        |

## /tra-hang-khieu-nai

| Câu                                                                                                                         | Nguồn                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Chỉ trả khi hàng có lỗi (in sai, hư hỏng, giao sai, giao thiếu), không trả vì đổi ý; hoàn tiền, không đổi hàng (soát A9, B) | `ReturnRequest.java:411` (`changeOfMindForStockItems`); vi:1515                           |
| Trong 7 ngày kể từ giao, tính trọn ngày theo giờ VN; HĐ có thể ghi khác; quá hạn thì coi là đã chấp nhận                    | `ReturnPolicy.java:12-54`; vi:1514                                                        |
| 1–10 ảnh                                                                                                                    | `ReturnPolicy.java:33,53`; `ReturnRequest.java:684,746`                                   |
| Gửi hàng về trong 14 ngày sau duyệt                                                                                         | `ReturnPolicy.java:53`; `ReturnRequest.java:755`                                          |
| Hàng duyệt trả luôn phải gửi về                                                                                             | `ReturnRequest.java:699,722` (17 BR-18)                                                   |
| Hàng về khu cách ly                                                                                                         | `ReturnReceiptService.java:587`; CLAUDE.md BE "Returns"                                   |
| Sale đề xuất hoàn theo dòng, người thứ hai duyệt; không đổi hàng, không giữ tín dụng ở bước này                             | `ReturnRequest.java` javadoc ≈ dòng 40-70; CLAUDE.md BE "Returns"                         |
| Bảo hành bản in 6 tháng (đoạn riêng, ngoài bảng trả hàng); lỗi bảo hành sau 7 ngày báo Sale qua chat (soát A8)              | yml:863; vi:1516; `ReturnPolicy.java:51-54,71` (yêu cầu trả hàng đóng sau 7 ngày)         |
| Thẻ "Giao thiếu" ở trang đơn và trong chat                                                                                  | CLAUDE.md BE P7b (chat card `DELIVERY_SHORTFALL`)                                         |
| Dung sai mặc định 5% số thùng, làm tròn xuống: chọn sẵn bớt                                                                 | yml:862; CLAUDE.md BE P7b                                                                 |
| Vượt dung sai: Sale chọn giao bù cùng đợt sau / chuyến riêng / bớt; quá 7 ngày thì chọn sẵn bớt                             | `ShortfallCard.java:14-25,43`; `M/V20270401000300:9,28-29`; `ShortfallCardJob.java:17-21` |
| Bớt theo đơn giá dòng đã gồm VAT, trừ vào các đợt, thừa thì hoàn hoặc khoản trừ; không đảo lại                              | CLAUDE.md BE P7b, P8 "Reduction" (GT-43)                                                  |
| Kênh khiếu nại: chat Sale                                                                                                   | yml:554-563                                                                               |
| Tranh chấp: thương lượng, quá 30 ngày thì ra toà                                                                            | vi:1528-1529                                                                              |

## /dieu-khoan

| Câu                                                                                                                                                                                                                                     | Nguồn                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Điều khoản áp dụng cho một đơn là điều khoản ghi trong hợp đồng của đơn; số trên trang là mặc định. Trang không nói chữ ký điện tử có giá trị pháp lý; chỉ nói hai bên ký, bản đã ký, trang chứng thực có QR mở trang xác minh (soát C) | KH:229; `CustomerSalesContractController.java:151-171`; `ContractVerificationController.java`                                                  |
| Quá ngày ký: HĐ không tự huỷ nhưng khách không ký được cho tới khi Sale dời ngày (soát A2)                                                                                                                                              | `CustomerSalesContractController.java:~140,155` (`CONTRACT_SIGN_DEADLINE_PASSED`)                                                              |
| Mã ký 10 phút; sai 5 lần thì mã hết hiệu lực                                                                                                                                                                                            | yml:891; `signing/ContractSignOtps.java:40-63` (MAX_ATTEMPTS 5)                                                                                |
| Bằng chứng ký: họ tên, chức danh, đồng ý, IP, trình duyệt, mã băm                                                                                                                                                                       | `CustomerSalesContractController.java:151-155,167-171`                                                                                         |
| Bảng thời hạn                                                                                                                                                                                                                           | các dòng tương ứng ở trên (yml:851-853, 870-872; `DefaultPaymentSchedule.java:13-28`; `ReturnPolicy.java:53`; yml:869; `Installment.java:246`) |
| Dung sai 5%, bảo hành 6 tháng, 2 vòng mẫu, phạt 8% + bồi thường, lãi chậm trả, bất khả kháng báo trong 7 ngày                                                                                                                           | yml:858,862,863,864; vi:1521-1523, vi:1525-1526                                                                                                |
| Trách nhiệm thiết kế                                                                                                                                                                                                                    | vi:1488                                                                                                                                        |
| Tranh chấp                                                                                                                                                                                                                              | vi:1528-1529                                                                                                                                   |

## /bao-mat

| Câu                                                                                                       | Nguồn                                                                                                        |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Các trường của form mở tài khoản; ô đồng ý không đánh sẵn, bắt buộc                                       | SF `features/lead/schemas.ts:53-70,87`                                                                       |
| Dữ liệu tài khoản và nơi dùng; tài khoản ngân hàng chỉ để hoàn tiền; email hoá đơn nhận hoá đơn           | kd 18:62-80; `EInvoice.java:45-46`; yml:403-407                                                              |
| Đăng nhập chỉ bằng email (soát A13)                                                                       | SF `login-screen.tsx:145`                                                                                    |
| Người nhận hàng (tên, số điện thoại) trong sổ địa chỉ                                                     | `J/customer/internal/entity/AddressJpaEntity.java:27-28`                                                     |
| Tin nhắn và tệp trong chat; tệp thiết kế, ảnh, tệp gốc; ảnh trả hàng                                      | module `chat`; `FileCategory.java`; `ReturnPolicy.java:33,53`                                                |
| Nhật ký thao tác kèm tài khoản, thời điểm, IP                                                             | `J/common/audit/AuditAspect.java:120,256-259`; `AuditLogEntity.java:103`                                     |
| Dịch vụ ngoài: báo giao dịch ngân hàng (SePay), hoá đơn điện tử, thư điện tử, lưu trữ tệp, bản đồ (Goong) | CLAUDE.md BE "SePay"; `invoicing`; yml (mail, storage); `J/customer/internal/service/AddressSuggestion.java` |
| Bằng chứng ký                                                                                             | `CustomerSalesContractController.java:151-155,167-171`                                                       |
| Trang xác minh không có số tiền, không có tên người                                                       | `ContractVerificationController.java:20-27`                                                                  |

## /cau-hoi-thuong-gap

Mỗi câu trả lời là bản rút gọn của một dòng ở trên và dẫn tới trang đó. Riêng một câu:

| Câu                                                                                | Nguồn                                                 |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Quên mật khẩu: "Quên mật khẩu?" ở trang đăng nhập, link dùng một lần trong 30 phút | HOP-DONG-API-B (đặt lại mật khẩu); SF `features/auth` |

## /lien-he

Chat với Sale: yml:554-563. Điện thoại, email, hotline, Zalo và pháp nhân đọc từ back end; trường nào trống thì không hiện.

## Chỗ code và tài liệu khác nhau (theo code)

1. **Ai chọn cách xử lý giao thiếu.** Điều khoản vi:3305 ghi Bên B (khách) chọn. Code: chỉ Sale chọn (GT-43, `ShortfallCard.java:14-25,43`). Trang theo code.
2. **Hàng lỗi: đổi hay hoàn.** vi:1515 ghi "đổi hoặc hoàn theo lựa chọn của Bên B". Code chỉ hoàn, không có đơn thay thế (`ReturnRequest.java` javadoc, 17 BR-18). Trang chỉ nói hoàn.
3. **Vòng mẫu miễn phí.** vi:1485 tính theo "mỗi mặt hàng". Code tính theo vòng của lệnh in (kd 14:485 D137, `ProductionSampleRoundController` countedRounds). Trang chỉ ghi "số vòng".
4. **Đổi địa chỉ.** vi:1500 ghi phải ký phụ lục trước. Code đổi ngay, kế toán ghi phụ phí sau (`ShippingAddressController.java:66-90`).
5. **Hạn phụ phí đổi địa chỉ.** Javadoc `InstallmentMilestone.java:25` ghi "due at once". Code cho 3 ngày (`Installment.java:246`). Trang ghi 3 ngày.
6. **Hiệu lực báo giá.** kd 14:92 ghi 30 ngày. BE ghi 14 ngày, chỉ cho báo giá lập từ yêu cầu (yml:851-853).
7. **Vận đơn và thuê xe ngoài** đã bỏ: công ty dùng xe và tài xế của mình (`DispatchLoad.java:17-35`). CLAUDE.md BE §4 vẫn mô tả việc thuê xe ngoài.
8. **Giá trị lỗi nhỏ được giữ hàng.** `ReturnPolicy.java:28` có `noReturnMaxValue` (2.000.000 đ). Nhưng `ReturnRequest.approve` từ chối `returnRequired = false` (dòng 699-722, 17 BR-18). Trang không nói tới chuyện giữ hàng.
9. **Form mở tài khoản** đã bỏ lựa chọn Hộp/Tô và câu dẫn NĐ 13/2023 (soát C).
10. **Màn mở tài khoản** đã bỏ "trong 1 ngày làm việc": back end không có nguồn (soát E).
