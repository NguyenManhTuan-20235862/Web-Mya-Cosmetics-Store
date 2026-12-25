# Bàn giao chặng 167 — 25/12/2026

**Phạm vi:** Store, `feature/stage-167-booking-party-gaps`, tách main `b811eb2` sau PR #90 (merge `9c42bad`) và #91. Không thay đổi Origin, Schedule, không deploy/merge, không dữ liệu thật. DEC-167-001 thay phần liên quan của DEC-166-001/002; không mở các mục hoãn khác. Mọi kết quả dưới đây dùng fixture mẫu.

## Kết quả từng việc

| Mục | Kết quả và bằng chứng |
|---|---|
| 167.1 AC-BOOK-43 | Migration 114 thay khóa cứng bằng điều kiện Nháp/OPEN thủ công, chưa từng cọc (hoàn hết vẫn khóa), chưa có hóa đơn/vận đơn kể cả giao đã hủy. Trigger deposit giữ cùng row lock; API quyền/phiên bản/replay, audit khách/địa chỉ trước–sau, reset địa chỉ khi đổi, tái dùng BookingCustomerPicker thêm khách nhanh. `stage-167-booking.test.ts`: đổi khách, print snapshot/HTML tên mới, khách cũ lịch sử, Staff scope và tranh chấp cả hai hướng; direct SQL guard và migration down/up; `stage-167-booking-customer.spec.ts` ở 390/768/1440. Không sinh lại PDF worker thực hoặc máy in trong ca này. |
| 167.2 AC-BOOK-24/35 | Tồn thực tế từ POS picker/booking line hiện tại và unit factor; vượt tồn chỉ cảnh báo, cả tạo và sửa. 5→đặt 10, 10→thùng 24, sửa 12; không reserve/post stock hoặc quỹ. `stage-167-booking.test.ts`, `booking-demand.test.ts`, `booking-directory-163.test.ts` (15/15 PG tổng 167.1–2); `stage-167-booking-stock.spec.ts` 3/3 Chromium. Staff không quyền xem ngừng kinh doanh không nhận tồn dòng lịch sử inactive; không hiển thị tồn giả. |
| 167.3 AC-BOOK-37 | Nhận cọc và bán tại quầy: Tiền khách đưa trống = đủ, thiếu khóa xác nhận, thừa 46.700 khi đưa 350.000 cho 303.300; không lưu tender, gửi thực thu duy nhất, retry cùng mã. `stage-167-booking-tender.spec.ts` 3/3 chiều rộng + 2 regression version; 39/39 PG hồi quy 6 suite, ca giữ 303.300 của `stage-166-booking-customers.test.ts`. E2E thật booking 25.000 đưa cho 20.000, tiền thừa 5.000, ledger đúng một lần. |
| 167.4 SUP-AC04 | CTE chung `supplier-directory-filter.ts` thống nhất điều kiện với directory/count/finance/totals/export; khoảng hai mút inclusive, gross theo ngày VN, nợ hiện tại signed (âm hợp lệ), Staff gọi bộ lọc 403, export chọn stale chặn. Không đổi công thức mua gộp/ròng/nợ, không migration. `stage-166-purchase.test.ts` ca SUP-AC04 và 19/19 PG ba suite; `supplier-directory.spec.ts` ca SUP-AC04 một ca kiểm 390/768/1440. Số đo bên dưới. |
| 167.5 CUS-AC029 | Loại SALE/PAYMENT/RETURN/ADJUSTMENT, 19 nguồn POS + giao chia đúng một nhóm; lũy kế toàn sổ rồi áp ngày/loại, giữ summary/nguồn/permissions. `stage-167-customer-debt-filter.test.ts` tạo đủ 19 loại thật; 13/13 PG qua các lượt, `customer-debt.spec.ts` 2/2 UI, ca mới cả ba chiều rộng. |
| 167.6 HH38 | Dùng trạng thái SKU hiện tại, nhãn “Ngừng kinh doanh” theo kiểu nhãn nhập/kiểm. Chi tiết/sửa OPEN, chuyển delivery từ phiếu, picker và dòng trả nhập. `stage-167-inactive-labels.spec.ts` 12/12 (bốn thao tác × ba viewport), đổi active bỏ nhãn; 13/13 PG hồi quy `stage-166-purchase` + `stage-166-sales-acceptance`. Không thay đổi quy tắc xử lý OPEN/khóa bán mới. BE-42 chưa nghiệm thu toàn phần. |
| 167.7 AC-BOOK-41 | `tests/e2e/booking-demand.spec.ts` — “AC-BOOK-41 preserves 10000 saved booking price after common price changes to 14000”: tạo/mở phiếu thật, đổi giá chung qua UI Hàng hóa, mở và lưu ở 390/768/1440; giá 10k, giá live 14k, nhu cầu 1, stock ledger và tổng hóa đơn không đổi. Runner E2E 7/7 không skip (37,3 giây). Lượt trước test mới kẹt ở locator vì đóng lại dòng auto-open; dùng aria-expanded, không tăng timeout, 7/7 lượt sạch. |

## Đo hiệu năng 167.4

Fixture chính xác chặng 164 (PostgreSQL 18.4, 10.000 SKU, 5.000 khách, 40.000 hóa đơn, 50.101 phiếu quỹ, 52.000 movement, tồn 162.000 khớp ledger, 100 phiếu nhập từ **1 NCC**, tổng mua gộp/ròng 200.000.000đ, nợ 0). `tests/performance/stage164.mts --seed --group=supplier --samples=30`: mỗi endpoint 1 warm-up và 30 HTTP app.inject có digest payload ổn định, tất cả HTTP 200; không đổi ngưỡng 500ms.

| Kịch bản | p50 ms | p95 ms | max ms | Result |
|---|---:|---:|---:|---|
| Danh sách khớp (inclusive 200m, nợ 0) | 28,24 | 34,84 | 35,11 | 1 |
| Finance khớp (gross/net/debt) | 26,16 | 33,61 | 34,97 | 1; 200m/200m/0 |
| Danh sách không khớp | 25,26 | 31,48 | 48,52 | 0 |

SHA-256 payload ổn định (theo thứ tự bảng): ec430653c188ff61257decc27c78598e9e6850d5f0c2b297e3e288e0578caa9b; 6c4add8c8dbbf4feab2ae9a6dc76bddce6d62a1bf5b984e1e80306c29b232aa9; 4b87449782f1445558ea8e1ba0de51d98568baf81256b1a3ee8c49b2d038f676.

Đạt p95 riêng từng request trên fixture theo plan. Không ngoại suy nhiều NCC hơn, tải đồng thời, export lớn hoặc staging. List/finance/export chung predicate nhưng các request riêng vẫn có snapshot giao dịch riêng nếu dữ liệu thay đổi giữa chúng. Range SQL dùng JIT-off cục bộ transaction, không thay DB global. Chưa xử lý p95 tổng Còn phải thu hóa đơn 166 (665ms); ngoài phạm vi 167.

## Ma trận và tài liệu

- Giữ 544 hàng hóa: 450 Đạt, 18 Kiểm tay, 46 Thiếu giao diện, 30 Hoãn (SUP-AC04 +1 Đạt, -1 Hoãn). 10 HH riêng: 7 Đạt, 2 Thiếu giao diện, 1 Hoãn (HH38 đạt ở mức test).
- Giữ 384 sales: 227 Đạt, 128 Chưa đạt, 29 Hoãn (6 mục +Đạt, -Hoãn). Không đánh dấu các BE/FE tổng là nghiệm thu.
- `docs/progress/stage-150-acceptance-matrix.md`, `stage-152-sales-acceptance-matrix.md` ghi tên ca; `docs-spec/07-management/decision-log.md` DEC-167-001; hướng dẫn Staff/Admin `03-dat-hang.md`, `14-het-ton.md`.

## Phần còn mở

- Mười một mục hoãn DEC-166-001 còn giữ: PRD-AC-11, 15; AC-PRICE-08, 10; AC-IMP2-29; AC-IMP-25; RET-AC29; AC-IC-078; EC-IC-032; HH44; AC-BOOK-27. Không mở gộp/kết thúc/sửa sau giao dịch, bốn báo cáo 168, hay tính năng ngoài plan.
- UI fixture giả API kiểm riêng tương tác, kết hợp PG thật kiểm tiền/nợ/tồn/quyền; riêng 167.7 là E2E trình duyệt + DB thật. Chưa khách nghiệm thu, máy in vật lý, dữ liệu thật, staging hoặc Go. Điều kiện 159/161/162 giữ nguyên.
- CI dự kiến chuẩn + paired, kết quả ở PR; chủ dự án tự review/sửa/merge.

## Kiểm tra tổng hợp (local)

- `pnpm api:generate` khớp `generated.ts` sau ghép; `pnpm lint`, `pnpm typecheck` (3 workspace), `pnpm test:unit` 150/150 (39 file), `pnpm build` đạt. Cảnh báo chunk Vite >500KB còn như trước.
- Nhóm E2E booking/cashbook/POS/seller 7/7 sau ghép, 0 skip; chưa chạy CI các nhóm khác ở thời điểm này.
- Full integration trên PostgreSQL/RustFS mẫu cô lập: 480 đạt, 2 skip theo điều kiện fixture (real Keycloak service token cần ORIGIN_FIXTURE_ADMIN và branding/PDF cần CI hoặc MYA_BRANDING_TEST), 0 lỗi, 100/101 file đạt, 198,38 giây. UI tập trung 10 file gồm ca mới và regression booking/customer/supplier: 45/45 Chromium, 0 skip, 1,4 phút; các mock dùng riêng cho tương tác không thay nghiệp vụ DB thật.
