# Chặng 177 — Excel, khách hàng, sổ quỹ và đối chiếu báo cáo

Nền: main `3fd99c230264eae9d29961c6d5212b61e52631a1` (PR #110 đã merge, cả workflow Store và Origin xanh). Nhánh `feature/stage-177-import-customer-cashbook`, độc lập chặng 176. Quyết định [ADR 0026](../adr/0026-stage-177-import-customer-cashbook.md), DEC-177-001..005. Dữ liệu mẫu, không deploy/không dữ liệu thật. Chủ dự án review/sửa/merge; ưu tiên merge 176 trước 177 để giữ thứ tự migration 126–129 rồi 130–133. Chặng 178 chỉ làm sau cả hai merge, main CI xanh.

## Phạm vi và bằng chứng

| Việc | Thay đổi | Bằng chứng kỹ thuật |
|---|---|---|
| 177.1–2 | Excel mẫu, chọn tệp, xem trước, nhập nguyên tử ≤1000 dòng; Admin, kiểm lại tại commit; NCC bỏ qua công nợ, không đụng tiền/nợ; mã NCC tuân chuẩn sẵn có. Migration 130 lưu khoá thao tác và kết quả idempotent. | `tests/integration/stage-177-party-import.test.ts`: 5 ca template/quyền, lỗi hàng/cột không viết, số 0 đầu/mã, NCC debt ignored, concurrent preview/commit, 1000+ hàng/batch >256KB. Lượt tập trung 5/5 (7,75s); tinh chỉnh chuẩn hoá tên NCC sau lượt này cần full regression. |
| 177.3 | Thêm/thay/xóa ảnh khách giới hạn 2 MiB, JPEG/PNG/WebP, kiểm bytes/decoder/mime, version; storage private, no-store, quyền khách và dữ liệu nhạy cảm. Migration 131. | `tests/integration/stage-177-customer-extras.test.ts` — 177.3 CUS-AC018: actual private customer photo API enforces permissions and validates bytes, type, size, version and replace/delete. API thật/PG; adapter storage trong test. |
| 177.4 | Doanh số khách theo khoảng ngày VN ≤31 ngày; cùng nguồn sale/return, không tính cọc/booking chưa thành hóa đơn, phí giao hoặc cộng lại lần thu. | Cùng file — 177.4 CUS-AC024–027: customer period ID and return dates agree with CUSTOMER_SALES, omit shipping, unconverted booking and other customer. Hai ca 177.3/4 đạt 2/2 (13,24s). |
| 177.5 | Danh bạ người nộp/nhận ngoài khách/NCC/NV, tên bắt buộc; tạo/đổi tên không sinh phiếu; snapshot tên cũ không đổi; liên kết ID nếu chọn danh bạ. Migration 132. | `tests/integration/cashbook-workspace.test.ts` — 177.5 saves other counterparties independently, chooses by ID, and freezes name snapshots on vouchers. |
| 177.6 | Hạch toán mặc định theo loại thu chi; vốn, tự sinh, chuyển quỹ, đảo luôn Không; phiếu tay lịch sử thiếu phân loại Không. Admin sửa cờ metadata phiếu tay còn hiệu lực có version/audit trước-sau, không đổi bút toán, tiền, quỹ, kho/nợ; danh sách/lọc/xuất cùng cờ. Migration 133. | Cùng file — 177.6 captures category defaults, filters/exports one accounting value and audits manual-only edits without ledger changes; `tests/integration/cashbook-migrations.test.ts` — 177 accounting migration snapshots classified defaults and leaves all existing cash rows unchanged. 3 file cashbook gồm `cashbook-category-export.test.ts`: 19/19 (23,44s). |
| 177.7 | Rà soát 128 AC bốn nhóm 173 và 127 AC ba nhóm cũ có nội dung mở 174/175; chỉ Đạt với nguồn trực tiếp, không mở thêm mode ngoài phạm vi. | [Ma trận bốn nhóm](stage-177-report-groups-matrix.md) và [127 tiêu chí](stage-171-reports-matrix.md); `tests/integration/stage-177-report-commons.test.ts` 2/2 (14,22s): quyền, ngày, filter, 21 hàng, Top10/tie, xuất đầy đủ snapshot, audit, không đổi bảng nguồn; test I177-A trong `stage-175-sales.test.ts` 1/1 (7,90s): A +2 triệu, B −1 triệu; tỷ suất 35% và N/A khi âm/0. |

## Bảng đối chiếu và việc còn thiếu

- 127 AC cũ: 113 Đạt, 1 Chưa đạt (AC-RSALES-035 số hóa đơn unique trong mode nhân viên), 13 Hoãn theo quyết định. Không suy diễn số hóa đơn từ số sự kiện thu tiền.
- Bốn nhóm 173: 41 Đạt, 87 Chưa đạt, 0 Hoãn (128 tiêu chí); thiếu chứng cứ và khác biệt legacy (tuần, filter/search, drilldown, group, riêng từng nghiệp vụ) ghi Chưa đạt, không đồng nghĩa mọi dòng là bug. Chưa dùng bằng chứng từ nhánh 176 chưa merge.
- BE-25/27/28/29, FE-22/24/25/26: cung cấp ma trận để chủ dự án xem xét nghiệm thu; không tự đánh dấu Schedule hoàn thành. Không làm báo cáo tài chính, không UAT khách/production/thiết bị thật.

## Kiểm thử cục bộ chặng 177

- Nhập Excel UI: 7 ca khác nhau đã đạt (2 kiểm parser phiếu nhập cũ, 5 kiểm Excel khách/NCC mới). Lượt đầu 6/7 do fixture điều hướng sai `/suppliers`; sửa đường dẫn kiểm thử thành `/purchase/suppliers`, rerun NCC và Staff 2/2 (17,8s), không đổi timeout hoặc logic nghiệp vụ.
- `tests/ui/stage-177-customer-extras.spec.ts`: 2/2 (10,7s), 390px Admin ảnh/doanh số và Staff không truy cập/không gọi API. Test storage adapter không phải chứng minh RustFS production.
- `tests/ui/stage-177-cashbook.spec.ts`: 2/2 (10,1s) 390/1440, chọn danh bạ trong form, sửa hạch toán và lọc. Rerun với mock phụ đúng tuyến, không giả định dịch vụ khác chạy.
- `tests/ui/stage-177-report-commons.spec.ts`: 1/1 (8,3s), bốn nhóm giữ filter hợp lệ và không hiện filter ngoài scope.
- Mã chức năng: 5536766, fa8ba17 (177.1/2), e3e62c4 (177.3/4), d384f4a (177.5/6). Cộng 12 ca UI tập trung đã đạt, không tính lại các ca rerun.

## Kiểm trước push

Head kiểm mã `75ac5d6` (bổ sung tài liệu bàn giao sau đó, không đổi code). `api:generate` exit 0, generated client không diff; `lint` exit 0; `typecheck` 3 workspace exit 0; `test:unit --maxWorkers 1` 178/178, 40/40 files, 31,41s; `build` exit 0 (352 modules, cảnh báo Vite chunk >500k vẫn hiện hữu); `git diff --check` sạch. Unit lượt đầu 177/178 phát hiện vòng phụ thuộc parties→reports; chuyển projection đọc vào reports bằng `75ac5d6` không đổi công thức/API/quyền; chạy lại toàn bộ cổng xanh. Ca PG import+customer cuối trên đúng code: 7/7, 12,36s.

Full integration/UI/E2E do CI đúng head PR (không ghi đạt trước kết quả); do hai chặng kiểm trên cùng máy, không chạy hai bộ full cùng lúc. Không tự nghiệm thu/merge/deploy.
