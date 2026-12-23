# Chặng 152 — Bằng chứng trước review

Base `fd47bde` (main đã merge #46/#66). Một nhánh `feature/stage-152-close-149-151`; chỉ thêm migration 091 và 092, không sửa migration lịch sử. Không chạy production hoặc dữ liệu thật; không đổi trạng thái nghiệm thu trong Schedule.

| Mã | Kết luận local | Tên kiểm thử / bằng chứng |
|---|---|---|
| 152.1 / TEST-02/03 | Đạt local | `run-goods-e2e.mjs` 9/9, `run-booking-e2e.mjs` 5/5 trên stack tích hợp, `run-employee-e2e.mjs` 6/6 thật Keycloak; gồm 14 ca trước skip. Không skip/flaky trong ba nhóm. |
| 152.1 / TEST-04 | Đạt kiểm cổng local; CI chung chờ | `e2e-coverage.test.ts` 2/2; `verify-e2e-coverage.mjs` đối chiếu danh sách 49 test và báo cáo JSON nhóm; từ ba báo cáo thực đã xác nhận 20 định danh. |
| 152.2 / FE-31, giảm giá phiếu đặt, BE-36/FE-33 | Đạt local phạm vi thay đổi | `booking-editor.spec.ts` Staff edit discount, `order-settings-links.spec.ts` Admin/Staff và VietQR; `stage-151-counter-permissions.test.ts` quyền, `booking-demand.test.ts` và `supplier-debt.test.ts` API; `print-snapshots.test.ts` bỏ QR không hỗ trợ. |
| 152.2 / BE-18, FE-16, AC-CASH-050 | Đạt local phạm vi chọn/xuất | `cashbook-category-export.test.ts` và `cashbook-category-export.spec.ts` (chọn hai phiếu qua trang, xuất đúng lựa chọn); `cashbook-workspace.spec.ts` ghi phiếu chọn loại/tải XLSX/đối soát; `cashbook-reconciliation.spec.ts` 2/2. Ngoại lệ tương thích API categoryId thiếu dùng OTHER đúng chiều, UI bắt buộc chọn. |
| 152.2 / COD thiếu, DEC-152-002 | Đạt local | `delivery-workspace.test.ts`: phân loại thiếu thành nợ hãng, không PT, audit/replay, trả hàng và nộp bù; `delivery-financial-returns.spec.ts`; `carrier-shortfall-migration.test.ts` rollback và danh mục VietQR V1 bất biến, khách không QR nợ hãng. 4 suite tích hợp COD/Sổ quỹ/in đạt 25/25. |
| 152.2 / SYS-AC-20 | Đạt local | `stage-145-security.test.ts`, `stage-151-counter-permissions.test.ts`, `print-snapshots.test.ts` 15/15 trên ba suite quyền; 401/403, phiên hết hạn và scope tải PDF. |
| 152.3 / CUS-AC001 | Đạt local | `customer-directory-http.test.ts` 8/8 gồm 25 active, 1 inactive; mặc định active 20 mới nhất; `customer-directory.spec.ts` giữ active khi reset. |
| 152.3 / AC-PRICE-13/23 | Đạt local | `price-list-workspace.test.ts` ca đích chạy 1/1; `price-list-workspace.spec.ts` ca UI không mở thao tác hoãn. |
| 152.3 / TEST-05 | Đạt local | `system-flow.spec.ts` đúng stack tích hợp 1/1, không skip; runner SQL xác minh tồn 9, nợ NCC 150000, quỹ 25000, COD trả/hoàn 27000 VND. |
| 152.3 / PM-15 và các mã công việc | Kết luận từng dòng đã lập; nghiệm thu đầy đủ chưa đạt | [Ma trận 150](stage-150-acceptance-matrix.md), [RET 149](stage-149-ret-ac-matrix.md), [ma trận khách/đơn/tiền](stage-152-sales-acceptance-matrix.md). Không còn nhãn Chưa đủ/Chờ kiểm stack; phân biệt thiếu chức năng với chưa có assertion đầy đủ, chỉ đánh Đạt nơi có tên test. |

## Giới hạn còn mở để review

- Hàng hóa/giá/mua hàng/kiểm kho: 544 dòng AC/TC/EC, 209 Đạt, 314 Chưa đạt, 21 Hoãn; bảng chi tiết RET 32 dòng (12 Đạt, 20 Chưa đạt) trùng phạm vi, không cộng đôi. Khách/đặt/POS/giao/trả/Sổ quỹ/hệ thống: 384 dòng, 73 Đạt, 298 Chưa đạt, 13 Hoãn. “Chưa đạt” gồm thiếu xác minh toàn điều kiện, không mặc định lỗi mã; các nhóm chức năng thiếu thật được liệt kê theo mã trong các bảng. Các lỗi nhỏ cụ thể đã xử lý có test; không mở rộng sang redesign các workspace lớn ngoài đợt.
- Chưa hoàn tất kiểm toàn điều kiện các bộ lọc, lựa chọn/cột/xuất nâng cao, tìm/quick-add hồ sơ, note và workspace chuyên biệt như ma trận. Dự báo chờ 153.3, người bán và Tổng quan chờ 153.1/153.2; không đánh dấu nghiệm thu thay chủ dự án.
- DATA-01 số dư thật, tích hợp website, máy in thật, RET-002 và production vẫn để mở. Một cảnh báo UI React key ở fixture kiểm kho ghi nhận nhưng không làm ca kiểm thử thất bại.
- Để review: CI chung phải chạy xong, kiểm toàn 49 test và không bỏ qua. Không merge trước kết luận review “Đạt”. Chặng 153 phải bắt đầu từ main đã merge 152.

## Cổng cuối nhánh 152

- `api:generate` khớp file sinh, typecheck tuần tự ba workspace, lint, **98/98 unit** (26 file), build đều đạt. Vite cảnh báo kích thước bundle >500 kB, không lỗi build.
- Vòng phụ thuộc `booking → cashbook → documents → receiving → inventory → cashbook` phát hiện ở unit, đã tách catalogue V1 sang lớp platform dùng chung; test module boundaries qua, sau đó 15/15 integration (`carrier-shortfall-migration`, `print-snapshots`, `supplier-debt`) đạt. Không sửa migration 088.
- UI nhóm thay đổi 11/12 ngay lượt đầu; một ca Staff edit bị Chromium `ERR_NETWORK_CHANGED`, chạy riêng đạt 1/1, không giảm assertions; thêm reconciliation 2/2 và E2E Booking hợp nhất 5/5. Không coi retry lỗi kết nối là flaky CI đã qua; chờ kết quả GitHub.