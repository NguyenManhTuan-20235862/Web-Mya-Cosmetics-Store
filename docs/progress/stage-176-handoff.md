# Chặng 176 — Bán hàng linh hoạt, phiếu đặt đầy đủ

Nền main `3fd99c230264eae9d29961c6d5212b61e52631a1`, sau PR #110, CI Store và Origin xanh. Nhánh `feature/stage-176-pos-booking`. Quyết định [ADR 0025](../adr/0025-stage-176-pos-booking.md), DEC-176-001..007 (bổ sung 28/12/2026). Chỉ test dữ liệu mẫu; không deploy, không dùng dữ liệu thật. Chủ dự án review/merge. Merge 176 trước 177 (migration 126–129 rồi 130–133).

| Việc | Phạm vi |
|---|---|
| 176.1 | Định danh từng dòng riêng bên POS, giao hàng và phiếu đặt; cộng tồn theo SKU/đơn vị cơ bản, nguồn trả/đổi theo ID dòng thực mua. Migration 126. |
| 176.2 | Admin sửa đơn giá, cảnh báo nếu thấp hơn giá vốn, lưu giá gốc và giá đã sửa; Staff không được gọi API ghi override; chuyển bảng giá không xóa override ngầm. |
| 176.3 | Admin có phân hệ Hàng hóa được thêm hàng từ POS theo form chung, giữ giỏ và thêm SKU mới tồn 0, phải nhập kho mới bán. |
| 176.4 | Bảng giá và ngày giao dự kiến của phiếu đặt; dùng giá snapshot, báo cáo Đặt hàng lọc ngày dự kiến trước cả khi có vận đơn; tự điền khi lập hóa đơn giao. Migration 127. |
| 176.5 | Gộp phiếu thủ công cùng khách, trạng thái OPEN, nguồn địa chỉ/quỹ tương thích; không Origin; phiếu cũ MERGED; mỗi dòng giữ giá trị ròng đã phân bổ, phiếu mới giữ ngày đặt phiếu chính. Cọc theo lineage nguồn thu, không sinh PT/PC. Admin có cọc; Staff chỉ phiếu của mình và không lịch sử cọc, phải đủ quyền. Migration 128. |
| 176.6 | Giao thiếu hoặc kết thúc phải lý do, không giao tiếp trên cùng phiếu; tính half-up trên dòng nguồn; cọc dư hàng thật chờ Admin hoàn; hủy trước lấy hàng mở lại lượng đặt, chỉ khôi phục tiền cọc thực còn giữ. Migration 129 mở proof view và snapshot, không viết lại migration main. |
| 176.7 | Ngày đặt riêng ngày tạo, phiếu cũ mặc định ngày tạo theo VN; Admin sửa không tương lai, audit trước/sau, không đổi ngày PT/hoá đơn. |

## Ca cốt lõi

`tests/integration/stage-176-pos-booking.test.ts`: lượt 4/4 (35s) chứng minh POS/delivery tách 3×68k + 2×60k = 324k, thêm vượt tồn bị chặn; trả/đổi dòng 60k; Staff override bị chặn; phiếu đặt tách dòng/bảng giá/ngày và lọc báo cáo; gộp 499.999 giữ giá trị, 400.000 cọc → invoice 300.000 → dư 100.000 hoàn thật, hủy trước pickup mở lại phiếu với 300.000 thực giữ. Sau lượt 4/4 bổ sung ca đồng thời, quyền cọc/phiếu riêng, proof snapshot và kiểm lại, chờ kết quả cuối.

UI 13/13 (23,6s), gồm `tests/ui/stage-176-pos-lines.spec.ts` 6 và `tests/ui/stage-176-booking-workspace.spec.ts` 7, 390/768/1440; Admin override, đổi bảng giá, hàng mới 0 tồn, Staff, unit factor; merge primary/version, sửa ngày/kết thúc, giao thiếu/cọc dư, ngày giao và dòng nguồn. Commit frontend `c8bb272`, `ef85791`.

## Kết quả kiểm cuối

- PG 34/34 (158,11s): 6 ca mới 176, 16 ca `stage-174-exchange.test.ts`, 8 ca `stage-145-security.test.ts`, 4 ca `stage-167-booking.test.ts`. Đã kiểm concurrency gộp và chuyển hóa đơn chỉ một thắng, gộp giữ đúng net và snapshot in cọc, hủy/hoàn đúng nguồn, Staff phiếu của mình và không lịch sử cọc.
- Sau sửa JIT, PG cuối 21/21 (15,87s), gồm 7 ca 176 (thêm Staff được cấp quyền giao thiếu có cọc Admin 40k→invoice30k, 10k dư được ẩn với Staff; Staff hoàn 403; không sinh tiền) và 14 ca `cashbook-workspace.test.ts` gồm tiền thật mẫu, rollback, fixture lỗi chủ ý được phát hiện.
- Đối soát sổ quỹ trên cùng ledger mẫu, JIT on 8.549ms so với off 63/59ms, kết quả JSON byte-equal, mọi sai lệch 0. Chỉ `SET LOCAL jit=off` trong transaction đọc của đối soát, không đổi công thức, không chỉnh timeout. E2E GET reconciliation thực HTTP200/92,07ms.
- Chromium UI 13/13 23,6s (2 file mới, 390/768/1440).
- E2E thật 9/9 trên DB fixture mới (34,7s, 0 skip/flaky): `tests/e2e/stage-176-booking-lifecycle.spec.ts` — 176 booking merge preserves real demand; Admin partially fulfills one invoice and closes remainder; `tests/e2e/stage-176-pos-lines.spec.ts` — 176 POS: split sale, override below cost, quick-create zero stock and receipt refresh; 7 ca hồi quy booking/cashbook/invoice/seller. R1 6/9: locator trùng label và SKU được chuẩn hóa uppercase, đối soát JIT; R2 8/9: 2 ca mới đạt nhưng đối soát timeout. R3 sửa query runtime đã đo (không tăng timeout), dùng fixture mới, cả 9 đạt. Runner CI giữ guard DB; bản local thay đúng DB/bucket thử riêng, không vào bản thật.
- Commit backend `af605c9`, return UI `dc48c47`, booking UI `21b983a`, tối ưu/Staff proof `cbc2d23`, E2E `9653045`.

## Kiểm trước push

Head code kiểm `bd9de74`, tài liệu bàn giao không đổi code. `api:generate` exit0, generated client không diff; lint lượt đầu 1 lỗi unused destructuring, sửa không đổi hành vi strip bookingLineId; rerun lint exit0, typecheck 3 workspace exit0, unit 178/178 (40 files, 43,14s), build exit0 (348 modules; cảnh báo chunk >500k hiện hữu), diff check sạch. PG/E2E trên `9653045` trước sửa lint một dòng không đổi logic; CI full sẽ kiểm đúng head. Không tự nghiệm thu/merge/deploy. Không dùng dữ liệu thật, không kiểm máy in vật lý/UAT khách/production.

## Sửa lỗi CI lượt đầu PR #113 (28/12/2026 20:47 VN)

Head `c227478`, workflow Store 52301876338: code, images, E2E xanh; integration 569 pass / 3 fail / 1 skip, UI 558 pass / 9 fail; Origin paired 52301876304 xanh. Không đánh dấu PR ready khi CI đỏ.

- UI 9 ca cũ: mock phiếu đặt chưa có ID dòng, unitId, unitFactor, quantityBase theo API đang dùng; mock price-list thiếu gây hiện alert thứ hai; nhãn Ghi chú được khớp chính xác và kiểm cả note dòng. Giữ các assertion giá, quyền, địa chỉ, phiên bản, retry và ghi nhận ID dòng bất biến, không tăng timeout. Commit `58dc4b4`; rerun `booking-customer.spec.ts`, `booking-editor.spec.ts`, `document-copy.spec.ts`, `stage-167-booking-customer.spec.ts` và 2 file UI 176: 30/30 (50,5s), exit0.
- PG pos-163: cờ Admin cho phép chi phí đơn vị 2.000,000000 (để cảnh báo dưới giá vốn đã duyệt). Vẫn không trả object_key/product-images cho Admin; Staff trước/sau quyền xem khách đặt đều không có unitCost, object_key, product-images. Không mở quyền hay đổi API.
- Hai ca stage167 timeout do danh sách có recursive lineage JIT compile. Cùng fixture 7 booking/4 PT cọc: pageSize100 JIT on 5.192ms, off 33ms, kết quả danh sách deep-equal; CSV 1.181 byte 89→8ms, byte-identical. Chỉ `SET LOCAL jit=off` trong hai transaction đọc sẵn có list/export, không đổi SQL, số tiền, quyền, snapshot hoặc giới hạn timeout. Hai ca cũ đạt 499ms/631ms thay vì timeout CI 30s.
- PG năm file (`pos-163.test.ts`, `stage-167-booking.test.ts`, `stage-176-pos-booking.test.ts`, `booking-demand.test.ts`, `stage-166-booking-customers.test.ts`) 24/24, 30,34s exit0, test timeout giữ nguyên. Commit `d032550`, `839bc94`.
- Static đúng head `839bc94`: codegen + generated clean, lint, typecheck, build exit0, unit178/178, 40 file, diff check sạch. Chạy lại CI trên đúng PR #113; không tự merge/deploy.
