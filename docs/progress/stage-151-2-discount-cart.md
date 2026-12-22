# Chặng 151.2 · Chuẩn bị giảm giá và nhiều giỏ POS

**Phạm vi phần này (local):** DEC-PND-005, INV2-D102–110, D116–119; chưa nối giảm giá vào giao dịch nghiệp vụ, không chạm DB/tiền/nợ/cọc/hủy hóa đơn trong khi 151.1 chưa hoàn tất. Không thay cờ production.

## Bằng chứng

| Tiêu chí | Kết quả | Kiểm thử |
|---|---|---|
| AC-INV2-37 / TC-INV2-37 · nhiều giỏ | Đạt phần POS live fixture: thêm và chuyển giỏ giữ riêng hàng, khách, bảng giá, tiền mặt/chuyển khoản/tài khoản và xác nhận của từng giỏ. Đóng giỏ có tương tác hỏi lại; đóng cuối mở giỏ trống. Không đổi/đóng giỏ khi checkout còn khóa retry. | [pos-consent.spec.ts](../../tests/ui/pos-consent.spec.ts) |
| AC-INV2-41 / TC-INV2-41 · tính tiền | Đạt **kernel thuần**, chưa phải nghiệp vụ checkout: giảm dòng VND/% rồi giảm toàn hóa đơn; BigInt/half-up, dư làm tròn vào cuối, nếu dòng cuối không đủ thì điều chỉnh ngược để không âm/vượt tiền dòng; toàn bộ 0 không chia 0. Snapshot giữ số tiền gốc, lượng, thứ tự, rule và tiền sau giảm; phát hiện stale kể cả tổng bằng nhau. | [sales-discount.test.ts](../../tests/unit/sales-discount.test.ts) |
| D118 · snapshot DB, áp dụng khi bán và trả | Chưa đóng; kernel và hợp đồng lưu trữ dưới đây sẵn để nối sau 151.1. | [sales-discount.ts](../../apps/server/src/modules/sales/sales-discount.ts) |

Giỏ lưu trong bộ nhớ khi màn POS còn mở; chính sách lưu/reload Pending, không tự lưu vào localStorage hoặc server. Không tự phát sinh chứng từ khi mở/đổi/đóng giỏ. Chưa thêm UI giảm giá live vì chưa có nơi ghi snapshot tài chính nhất quán.

Kiểm local: 5/5 unit và 6/6 Chromium API giả lập POS, kể cả retry cùng request ID, stale consent và giao hàng; lint thay đổi sạch. CI từ xa chưa xác minh.

## Yêu cầu nối nghiệp vụ sau 151.1

1. Thêm **migration mới từ số 080 trở lên theo điều phối**, không sửa migration cũ. Mỗi chứng từ booking/POS/delivery cần snapshot có version, id/thứ tự dòng ổn định, giá gốc, lượng, loại/giá trị giảm dòng, tiền gross, tiền giảm dòng, giảm toàn phiếu (loại/giá trị), phân bổ từng dòng và net VND. Có thể lưu bảng snapshot quan hệ với FK tới chứng từ/dòng kèm check `0 <= discounted <= gross` và tổng dòng net bằng tổng hàng; không dùng snapshot client để ghi. Dòng hóa đơn đã ghi nhận bất biến. Giữ giá lịch sử gốc để truy vết; không thay bằng giá sau giảm chia lượng có thể mất số dư.
2. Backfill chỉ các bản cũ **không có giảm**: net = giá gốc × lượng, giảm bằng 0. Không đổi tiền/tồn/công nợ cũ, đối chiếu tổng từng hóa đơn và tổng lịch sử trước–sau. Nếu bản ghi không khớp, dừng migration thay vì sửa dữ liệu âm thầm; rollback phải bảo vệ dữ liệu đã phát sinh giảm giá.
3. POS lúc checkout khóa giá và đơn vị hiện hành (priceAndLock), tính lại kernel server và so snapshot preview đã xác nhận; cập nhật request hash gồm thứ tự và các rule giảm giá, không sort mất thứ tự dòng cuối. Trả 409 khi stale, không ghi tiền/nợ/tồn. Phân bổ cọc chỉ trừ net một lần; booking → hóa đơn phải giữ snapshot đã lưu. Không cho giá/giảm giá thay đổi sau ghi nhận.
4. Nối các bên đọc: `booking-deposits.ts` hiện cộng lượng × giá; `pos-source.ts`, `delivery/create.ts` và `delivery/settlement.ts` cần giá trị net từ snapshot; `invoice-directory.ts` / in cần hiện giảm giá; `return-source.ts`, `return-post.ts` và các luồng chuyển hoàn phải tính trên net nguồn. Kernel có `salesRefundForQuantity` chia mức hoàn theo lượng lũy kế, phần trả cuối khớp net đã ghi và không vượt mức. `reports/daily-goods.ts` đang tính lượng × giá gốc, cần dùng net và giá trị hoàn thực. Phí giao hàng là dòng riêng, không tính doanh thu.
5. Sau khi API và nguồn đọc hoàn tất, mới nối giảm giá dòng/toàn phiếu vào giỏ; giữ rule cục bộ riêng từng giỏ và reset xác nhận payment khi cả rule hoặc snapshot thay đổi dù tổng trùng. Đồng bộ OpenAPI/client, test post/replay/rollback, nguồn trả hàng và báo cáo; chạy xuyên suốt 151.7. Cọc/giao hàng, hủy, Staff, Mẫu in và đối soát công nợ không nằm trong phần commit chuẩn bị này.

## 151.2 integration (migration 080)
- POS and delivery capture versioned exact line/document rules plus net line snapshots; booking draft/edit and conversion use the stored rule and source price, not later catalogue price. Legacy reads retain gross fallback; net refunds use cumulative quantity so residual is returned exactly once. Daily goods reports use line net and recorded return net. OpenAPI and generated client updated.
- Identified manual OPEN booking can become a delivery invoice with one booking version and source price proof. Existing deposit is allocated to delivery exactly once without generating another receipt. COD starts at total less deposit. Cancellation before pickup clears COD, releases the historical deposit allocation with actor and time, and reopens the booking, allowing it to be reconverted. Posted POS is never cancellable.
- There is no existing direct pre-pickup delivery cash receipt source; this change does not fabricate a cash refund voucher. Standalone prepayment receipt and its matched cancellation disbursement remain explicitly out of scope, pending an actual verified receipt source. A booking deposit released to its original booking is not refunded in cash. Delivery customer debt ledger and deposit/COD return settlement are integrated by 151.1/151.3 follow-up.
- Read-only Order Settings retained; existing goods settings links and route remain. POS UI includes independent per-cart discount rules and consent invalidation. Booking UI supports discount inputs and delivery conversion.
- Local verification: 45 existing targeted unit/integration tests passed; 2 additional integration tests passed (filtered run, 32 unrelated intentionally skipped); 7 Chromium POS tests passed; server/web type-check passed. Full stacked regression still required before PR.
