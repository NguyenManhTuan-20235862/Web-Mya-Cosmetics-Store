# Chặng 173 — Bốn báo cáo trước khi khách thử Store

**Nhánh:** feature/stage-173-reports, nền main 51a3189 (PR #105 đã merge; hai workflow main xanh trước bàn giao). Chỉ dữ liệu mẫu. Không đổi mã Origin, không deploy, không tự nghiệm thu. 121–122 bỏ trống (không migration).

## Việc đã thực hiện

| Việc | Kết quả kỹ thuật | Commit |
|---|---|---|
| 173.1 | DEC-173-001/002 bổ sung ADR 0006/0017, decision log, 4 đặc tả; 4 nhóm/11 mode trong Report Viewer; chỉ Admin, quyền kiểm lại tại API, filter-options, snapshot và export. Mặc định Bảng/Hôm nay, Top 10, CSV/XLSX/PDF/in, không kênh bán/chi nhánh. | 1ffbfd6, 0bb9978, 2812ca4 |
| 173.2 | Đặt hàng · Hàng hóa: mỗi dòng phiếu đã lưu (DRAFT/OPEN/COMPLETED) một lần, luôn loại hủy; giá trị dòng merchandiseVnd trước giảm toàn phiếu, không trừ cọc; ngày lập, dự kiến giao, trạng thái, khách (kể cả Khách lẻ), SKU/tên, nhóm con, người nhận đặt. Số lượng phân biệt đơn vị, biểu đồ lượng cùng đơn vị. | e59647c |
| 173.3 | Khách hàng · Bán hàng/Lợi nhuận/Công nợ/Hàng bán theo khách: nhóm ID, Khách lẻ một dòng và có lọc riêng ở mode bán; ledger signed cho nợ đầu/tăng/giảm/cuối; chung nguồn doanh thu/chi phí lịch sử với Bán hàng; hàng theo khách × SKU × đơn vị; link hồ sơ ID. | 2a0f528, 66deb91 |
| 173.4 | NCC · Nhập hàng/Công nợ/Hàng nhập theo NCC: snapshot phiếu nhập hoàn thành, trả hoàn thành, không tính thanh toán vào giá trị nhập; ledger signed và đối chiếu hồ sơ; hàng theo NCC × SKU × đơn vị; link hồ sơ ID. | 66deb91 |
| 173.5 | Nhân viên · Bán hàng/Lợi nhuận/Hàng bán theo người bán: nhóm seller ID, tên/mã hiện tại từ hồ sơ, trả theo người bán gốc của hóa đơn; không gộp trùng tên, không dùng người nhận trả; giá vốn ròng theo nguồn lịch sử, thiếu N/A; Top10 lợi nhuận theo số lợi nhuận chính xác. | 2a0f528 |
| 173.6 | Test thật API/PG, Chromium, quyền, chứng từ, file xuất cùng snapshot, đối chiếu doanh thu thuần đồng tuyệt đối. | caceeeb |

### Bằng chứng nguồn và giới hạn

- reports/sales.ts: nguồn chung sale-date events (POS, DELIVERY, POS_RETURN, DELIVERY_RETURN, LEGACY_CARRIER), lọc theo khoảng giờ Việt Nam và customer_id, seller_id. POS trả và giao trả lấy customer/seller từ hóa đơn nguồn. Tổng tiền hàng loại phí giao thu khách. cost_lines/cost_totals kiểm movement gốc; nếu chưa đủ bằng chứng thì N/A (không lấy giá vốn hiện tại, không coi 0). Chỉ gộp theo ID với Customer/Employee; các chế độ Bán hàng cũ vẫn dùng cùng nguồn.
- reports/goods-sales.ts: cùng nguồn dòng bán/trả, giá net snapshot sau phân bổ; mới thêm chiều customer/seller. Mỗi dimension × product ID × unit ID, không cộng chéo đơn vị. Không tự suy quy đổi khi thiếu unit/cost. stage173-groups.ts: gộp tiền bigint, Top 10 lượng riêng từng đơn vị, nhãn có mã và tên đối tượng.
- reports/booking.ts: bookings.created_at, không suy ngày đặt riêng; pricing_snapshot.lines.merchandiseVnd là giá trị đã giảm dòng nhưng chưa giảm toàn phiếu. Phiếu không có vận đơn/thời điểm giao còn xuất hiện khi không lọc ngày dự kiến; chỉ khớp lọc ngày dự kiến nếu có shipments.expected_at thật từ hóa đơn giao đã liên kết, kể cả ngày tương lai. Không thêm trường nhập ngày dự kiến vào Phiếu đặt (ngoài phạm vi 173).
- reports/party-debt-supplier.ts: dùng customerLedgerEvents + proof của customerDebtSummarySet, supplier_debt_ledger cho NCC. Nợ cuối theo cutoff kỳ/asOf, nợ có số đầu kỳ mà không phát sinh vẫn hiện; đối chiếu hồ sơ hiện tại khi kỳ kết thúc hiện tại. Không tự xác minh số dư nhập chuyển đổi; nếu nguồn không chứng minh được thì N/A. Giá trị nhập documents.snapshot.totalMinor và line lineTotalMinor, trả purchase_returns.total_minor/purchase_return_lines.net_minor; thiếu snapshot dòng không lấy giá hiện tại. NCC chưa có ID từ phiếu lịch sử hiển thị Chưa xác định NCC, không tạo hồ sơ giả; riêng trường hợp phiếu lịch sử thiếu ID chưa có fixture kiểm chứng.
- 173 chỉ mở phạm vi đã chốt, dùng khung Viewer cũ (không dựng lại đầy đủ layout drill-down KiotViet hoặc thêm tìm SĐT riêng). Cặp date-range giới hạn 31 ngày, 50.000 dòng nguồn, 8 MB snapshot, PDF 1.000 dòng, thời hạn query 8s như viewer hiện hành. Benchmark lớn 31 ngày sẽ kiểm chung ở 175 sau khi 174 merge, chưa có p95 cho mode mới. Không tự suy AC Pending hoặc nghiệm thu BE/FE.
- 174 và 175: khi tích hợp Đổi hàng/Trả nhanh, cập nhật nguồn sự kiện reports/sales.ts và nguồn dòng reports/goods-sales.ts để Customer/Employee/Sales/Goods đều dùng cùng cơ sở; không tạo sự kiện tiền riêng từ giá trị bù. Công nợ/nhập hàng tiếp tục theo ledger/chứng từ nguồn. 175.1 mục Nhân viên ở Bán hàng tái sử dụng projection EMPLOYEE_SALES. Không chạm nghiệp vụ 174 trên nhánh 173.

## Kiểm thử mới (test thật DB PostgreSQL, không giả kết quả)

tests/integration/stage-173-reports.test.ts — 8/8:

- 173.2: saved booking line before document discount, canceled booking excluded
- 173.3/5/6: customer, employee and sales net agree; original seller return and cost
- 173.4: receipt and purchase return value independent of supplier payment, ledger reconciles
- 173.2: one completed booking, actual expected shipment date; no inventory or cash report writes
- 173.5: duplicate seller names use distinct IDs; returned by admin attributed to originating seller; missing delivery cost stays N/A
- 173.1: Staff with daily report viewing cannot query, export or enumerate any of eleven Admin modes
- 173.3/4: period opening before day, independent ledger deltas, no activity balance and current profile match
- 173.6: every report exports numeric total from the same retained snapshot; PDF/print available for all screens

Đối chiếu mẫu: hóa đơn 200.000 của khách + 100.000 khách lẻ − trả 100.000 = 200.000 VND đúng đồng ở SALES_TIME, CUSTOMER_SALES/PROFIT/GOODS, EMPLOYEE_SALES/PROFIT/GOODS; giá vốn 80.000 và lợi nhuận gộp 120.000. Phiếu đặt 2 × 100.000 giảm dòng 10% thành 180.000, không lấy số 170.000 sau giảm toàn phiếu; phiếu hủy không tính. Phiếu đặt chuyển giao 10.000 + phiếu tạm 5.000 = 15.000; lọc ngày dự kiến chỉ 10.000. Khách đầu kỳ 20.000 giảm 5.000 -> 15.000; NCC đầu kỳ 16.000 giảm 3.000 -> 13.000; khớp hồ sơ. Nhập 74.000, trả NCC 37.000 -> 37.000; thanh toán 10.000 chỉ đổi nợ 37.000 -> 27.000, không đổi giá trị nhập. Hai NV trùng tên khác ID, trả do Admin xử lý vẫn quy NV gốc; hóa đơn giao chưa xuất kho không có giá vốn -> N/A, không bị thay 0.

CSV/XLSX kiểm giá trị tổng cùng snapshot, ô tổng Excel numeric cho đủ 11 mode; PDF và in trả file PDF hợp lệ cho 4 nhóm (không phải in máy vật lý).

tests/ui/stage-173-report-access.spec.ts: "173.1: Staff with report.daily permissions sees only Cuối ngày, deep link cannot open an admin mode".

tests/e2e/stage-173-reports.spec.ts: "173.1–173.6: four admin reports share viewer, every mode, Top 10 and exported snapshot on real API/PG" chạy bằng runner sales-return, kiểm thật 11 mode, Top lợi nhuận, Top số lượng Chai/Hộp riêng, link hồ sơ khách/NCC/NV, tải file CSV và PDF/XLSX/in, giao diện 1440/768/390, không tràn trang. Hai test cũ chỉ có danh sách 3 báo cáo cập nhật đúng yêu cầu DEC-173-001 thành 7, giữ assertion cũ về quyền/Pending/filters.

## Kiểm trước push

Head code/test đã kiểm: caceeeb. Lint, typecheck (3 workspaces), api:generate (client khớp không diff), build: exit 0. Unit 175/175, 40 files (12,70s). Build vẫn có cảnh báo chunk >500k hiện hữu, không nới ngưỡng.

Integration full: 535 pass, 2 conditional skip, 0 fail, 110 file pass/1 skip, 662,89s (local PG18.4 riêng + RustFS). Hai cổng skip theo điều kiện có sẵn ở origin-infrastructure.test.ts (real Keycloak fixture, thiếu ORIGIN_FIXTURE_ADMIN) và store-branding.test.ts (browserRequired); không thêm skip cho mode 173. Targeted trước sửa: 3/3 đỏ vì chưa có mode, sau sửa 8/8 xanh (16,87s), không tính lượt fixture cổng bị reserved hoặc syntax test lỗi là đạt.

Report/Sales return E2E full: 11/11, 55,2s, gồm 10 test hồi quy và 1 test 173; 0 skip/flaky. Lượt đầu 10/11 do selector label kỳ không khớp accessible name, sửa thành selector role combobox theo cây AX thực tế, chạy lại trọn bộ. Không tăng timeout.

UI full: 534/534 pass, 0 skipped, 0 flaky, 0 unexpected (JSON stats: 846.147,585 ms), exit 0, hai worker. Lượt đầu bị cổng 5174 chiếm, không chạy ca nào và không tính Đạt; chạy lại trọn bộ trên đúng worktree khi cổng trống. Kết nối máy chập chờn trong lượt chạy lại nhưng tiến trình cục bộ tiếp tục tới cuối, xác minh exit và JSON, không suy từ tiến độ. Không dùng lại web server dự án khác.

Chờ CI theo đúng head PR, không tự nhận CI trước khi có kết quả. BE-25/27/28/29, FE-22/24/25/26 đề nghị chủ dự án review/nghiệm thu phạm vi 173; chưa nghiệm thu shop, chưa đo hiệu năng lớn (175), chưa deploy, không dùng dữ liệu thật hoặc máy in thật.

## Sửa sau review — 28/12/2026

- Người bán: hóa đơn ghi trước khi tài khoản được gắn hồ sơ nhân viên nay gộp về hồ sơ đó, ở báo cáo Nhân viên và bộ lọc Người bán của mọi báo cáo.
- Tìm hàng không dấu dùng chung `goods-search.ts` cho năm báo cáo hàng hóa.
- Giá vốn, lợi nhuận và phần Tổng hợp hiện theo dạng tiền Việt trên màn hình, PDF và bản in; CSV và Excel giữ số gốc.
- Chọn nội dung rồi bấm Lập báo cáo ngay không còn lập lại nội dung cũ (lỗi có từ trước chặng 173).
