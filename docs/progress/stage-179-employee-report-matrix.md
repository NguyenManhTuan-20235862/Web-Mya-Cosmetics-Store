# Chặng 179.5 · Ma trận Báo cáo Nhân viên

Phạm vi: đúng 26 AC/TC trong `docs-spec/06-testing/bao-cao/report-employee-ac-tc.md`. Dữ liệu mẫu trên PostgreSQL riêng, giao diện Chromium mock API để kiểm trạng thái/biểu đồ. Không tự nghiệm thu, không đổi công thức, không deploy. Chỉ Đạt khi bằng chứng đủ; không suy rộng Hoãn.

Các tiêu chí đã Đạt ở chặng 177.7 giữ bằng chứng kỹ thuật cũ, ghi rõ tên/handoff trong `docs/progress/stage-177-report-groups-matrix.md`. Mặc định Bảng/Hôm nay theo DEC-173-001, không yêu cầu Chart/Tuần này cũ; chọn Tuần này dùng quy tắc mới DEC-179-001.

| Mã test | Tệp · tên test chính xác |
|---|---|
| E179-1 | `tests/integration/stage-179-employee-report.test.ts` · 179.5 REMP-02: exact two sellers 13,189,300 minus 2,235,000 equals 10,954,300 |
| E179-2 | Cùng tệp · 179.5 REMP-04/05/06/07/18: original A 300k, three collections and B receives 100k next day |
| E179-3 | Cùng tệp · 179.5 REMP-07/08/10: later COD, booking and cancelled delivery excluded, inactive seller remains in each mode |
| E179-4 | Cùng tệp · 179.5 REMP-16/19/20: odd document discount, damaged return and distinct quantity units |
| E179-5 | Cùng tệp · 179.5 REMP-24/25: preparing and abandoning print leaves stock, cash, debt and documents unchanged |
| U179-1 | `tests/ui/stage-179-employee-report.spec.ts` · 179.5 REMP-03/13/14: employee chart exact hover, signed bars and empty table |
| U179-2 | Cùng tệp · 179.5 REMP-15/26: stale employee mode response cannot replace newest, error, forbidden and zero remain distinct |
| U179-3 | Cùng tệp · 179.5 REMP-24: abandoning employee print preparation leaves the existing report and sends no business mutation |
| E1 | `tests/integration/stage-173-reports.test.ts` · 173.5: duplicate seller names use distinct IDs; returned by admin attributed to originating seller; missing delivery cost stays N/A |
| E2 | Cùng tệp · 173.5: sales made before the account was linked to an employee stay one seller, with one filter choice |
| P1 | Cùng tệp · 173.1: Staff with daily report viewing cannot query, export or enumerate any of eleven Admin modes |
| X1 | Cùng tệp · 173.6: every report exports numeric total from the same retained snapshot; PDF/print available for all screens |
| C18 | `tests/integration/stage-177-report-commons.test.ts` · 177.7 four groups: 21 actual sources, stable Top 10 and full frozen export, audit and business tables unchanged |
| C19 | `tests/ui/stage-177-report-commons.spec.ts` · 177.7 four report groups retain compatible filters, collapse sidebar and keep unsupported controls out |
| U1 | `tests/e2e/stage-173-reports.spec.ts` · 173.1-173.6: four admin reports share viewer, every mode, Top 10 and exported snapshot on real API/PG |
| U2 | `tests/ui/stage-173-report-access.spec.ts` · 173.1: Staff with report.daily permissions sees only Cuối ngày, deep link cannot open an admin mode |
| H1 | `tests/integration/stage-174-exchange.test.ts` · 175.5 thirteen revenue views and profit reconcile for exchange, damaged and quick returns |

## 26 tiêu chí

| AC/TC | Kết quả | Bằng chứng hoặc khoảng thiếu |
|---|---|---|
| AC/TC-REMP-01 | Đạt | C19, U1 theo DEC-173-001: mặc định nhóm Nhân viên là Bán hàng, Bảng/Hôm nay. |
| AC/TC-REMP-02 | Đạt | E179-1: đúng hai dòng shop 8.734.300, Hoàng 2.220.000; tổng 13.189.300 − 2.235.000 = 10.954.300. |
| AC/TC-REMP-03 | Đạt | U179-1: hover shop 8.734.300, Hoàng 2.220.000, đúng dữ liệu. |
| AC/TC-REMP-04 | Đạt | E179-2 (PG): A bán 300.000, B là tài khoản thực nhận trả 100.000; gộp hai kỳ A=200.000, lọc B=0 và không có dòng giả. E1 đối chiếu seller gốc. |
| AC/TC-REMP-05 | Đạt | E179-2: kỳ bán giữ 300.000, kỳ trả −100.000, giá vốn hoàn 40.000 và LN −60.000. |
| AC/TC-REMP-06 | Đạt | E179-2: ba phiếu thu mỗi 100.000 đều phân bổ vào cùng một invoice, doanh thu kỳ bán vẫn 300.000. |
| AC/TC-REMP-07 | Đạt | E179-2, E179-3: thu nợ và COD ngày sau, công nợ về 0, kỳ sau không thêm doanh thu; COD gộp 120.000 = 115.000 tiền về + 5.000 phí, doanh thu gốc 100.000. |
| AC/TC-REMP-08 | Đạt | E179-3: phiếu đặt DRAFT, OPEN và hóa đơn giao hủy cùng ngày không đi vào doanh thu (0 dòng), giữ sale trước đó 100.000. |
| AC/TC-REMP-09 | Đạt | E1, E2: trùng tên vẫn hai ID, tài khoản gắn hồ sơ không tạo thêm nhân viên. |
| AC/TC-REMP-10 | Đạt | E179-3: nghỉ việc qua API, filter-options vẫn có ID, cả EMPLOYEE_SALES/PROFIT/GOODS lọc đúng một dòng 100.000 ở kỳ phát sinh. |
| AC/TC-REMP-11 | Đạt | H1: trả nhanh không tự gán seller, giữ Chưa xác định. |
| AC/TC-REMP-12 | Đạt | C18: 21 người, hai trang, Top10, tổng đầy đủ. |
| AC/TC-REMP-13 | Đạt | H1, U179-1: trục giữa 0, thanh âm nằm bên trái; hiển thị -100.000. |
| AC/TC-REMP-14 | Đạt | U179-1: không dữ liệu chuyển bảng trống, không dòng giả. |
| AC/TC-REMP-15 | Đạt | U179-2: POST cũ chưa xong thì khóa chọn; GET snapshot cũ bị trì hoãn khi chọn mode mới, không ghi đè kết quả mới. |
| AC/TC-REMP-16 | Đạt | E179-4: giảm 1đ trên hai dòng giá 100.000, phân bổ 99.999 + 100.000 = 199.999, tổng seller bằng nguồn, không trừ lặp. |
| AC/TC-REMP-17 | Đạt | E1: giao chưa lấy, giá vốn/lợi nhuận/tỷ suất đều N/A. |
| AC/TC-REMP-18 | Đạt | E179-2: profit âm −100.000 và net 0 đều có tỷ suất null (N/A), giá vốn và LN xác minh. |
| AC/TC-REMP-19 | Đạt | E179-4: trả hỏng giảm doanh thu đã phân bổ nhưng giá vốn seller vẫn 120.000, tồn 17 không nhập lại. |
| AC/TC-REMP-20 | Đạt | E179-4: cùng SKU bán Chai và Hộp factor 2, mỗi dòng số bán 1; tổng và Top10 số lượng theo đơn vị, không cộng chéo. |
| AC/TC-REMP-21 | Đạt | P1, U2: Staff bị từ chối mọi mode Nhân viên. |
| AC/TC-REMP-22 | Đạt | P1, U2: Admin-only, không truy vấn/enum/đọc file hoặc mở UI Nhân viên cho Staff. |
| AC/TC-REMP-23 | Đạt | C18, X1: đủ 21 dòng, file numeric cùng snapshot, ghi thêm giao dịch không đổi xuất cũ. |
| AC/TC-REMP-24 | Chưa đạt | E179-5 tạo PDF thật và fingerprint bất biến; U179-3 đóng phần chuẩn bị in, chỉ POST export, không sửa giao dịch. Chưa xác minh hộp thoại in native OS. |
| AC/TC-REMP-25 | Đạt | C18 và E179-5: fingerprint nguồn tài chính, kho và chứng từ khi xem/lọc/xuất không đổi. |
| AC/TC-REMP-26 | Đạt | U179-2: 0 hợp lệ hiển thị 0, API500 và 403 có thông báo riêng, không còn dòng cũ. |

Tổng: 25 Đạt / 1 Chưa đạt / 0 Hoãn. PostgreSQL/API E179-1–5: 5/5, 9,43 giây exit 0; Chromium U179-1–3 đều đạt (tổng 5/5 UI 12,9 giây). Chưa đề nghị nghiệm thu BE-29/FE-26 vì hộp thoại in native chưa được kiểm.
