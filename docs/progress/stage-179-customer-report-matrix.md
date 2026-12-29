# Chặng 179 · Ma trận báo cáo Khách hàng (30 tiêu chí)

Phạm vi mã Schedule BE-27, FE-24, không tự nghiệm thu. Đối chiếu các tiêu chí trong docs-spec/06-testing/bao-cao/report-customer-ac-tc.md. Bằng chứng đã có từ chặng 177 được giữ nguyên; chỉ nâng kết quả khi có kiểm thử trực tiếp đầy đủ. Không dùng dữ liệu thật hoặc triển khai.

## Bằng chứng (mã tham chiếu trong các bảng)

| Mã | File · tên test chính xác |
|---|---|
| B1 | `tests/integration/stage-173-reports.test.ts` · 173.2: saved booking line before document discount, canceled booking excluded |
| B2 | Cùng file · 173.2: one completed booking, actual expected shipment date; no inventory or cash report writes |
| M1 | Cùng file · 173.3/5/6: customer, employee and sales net agree; original seller return and cost |
| N1 | Cùng file · 173.4: receipt and purchase return value independent of supplier payment, ledger reconciles |
| E1 | Cùng file · 173.5: duplicate seller names use distinct IDs; returned by admin attributed to originating seller; missing delivery cost stays N/A |
| P1 | Cùng file · 173.1: Staff with daily report viewing cannot query, export or enumerate any of eleven Admin modes |
| D1 | Cùng file · 173.3/4: period opening before day, independent ledger deltas, no activity balance and current profile match |
| X1 | Cùng file · 173.6: every report exports numeric total from the same retained snapshot; PDF/print available for all screens |
| E2 | Cùng file · 173.5: sales made before the account was linked to an employee stay one seller, with one filter choice |
| G1 | Cùng file · 173.2/4: every goods report finds a product without typing accents and treats wildcards as text |
| D2 | Cùng file · 175.6: customer debt report shares full-history directory proof without widening period sums or including unrelated parties |
| N2 | Cùng file · 175.6: supplier goods expands receipt line snapshots without duplicating quantities or inventing missing money |
| C17 | `tests/integration/stage-177-report-commons.test.ts` · 177.7 common report contract: all derived modes deny invalid dates, unsupported dimensions and Staff access |
| C18 | Cùng file · 177.7 four groups: 21 actual sources, stable Top 10 and full frozen export, audit and business tables unchanged |
| C19 | `tests/ui/stage-177-report-commons.spec.ts` · 177.7 four report groups retain compatible filters, collapse sidebar and keep unsupported controls out |
| U1 | `tests/e2e/stage-173-reports.spec.ts` · 173.1–173.6: four admin reports share viewer, every mode, Top 10 and exported snapshot on real API/PG |
| U2 | `tests/ui/stage-173-report-access.spec.ts` · 173.1: Staff with report.daily permissions sees only Cuối ngày, deep link cannot open an admin mode |
| H1 | `tests/integration/stage-174-exchange.test.ts` · 175.5 thirteen revenue views and profit reconcile for exchange, damaged and quick returns |
| H2 | Cùng file · 174 AC-SRET-51: explicit exchange 759000 against 39000 gives exactly 720000 actual refund, no invented receipts |
| H3 | Cùng file · 174 DEC-174-003: ordinary damaged return reduces sale value without stock or cost reversal |
| S1 | `tests/integration/stage-175-sales.test.ts` · 175.1 AC-RSALES-025/026/027: exact line/header discount, no double allocation, sale-day source and zero denominator |
| S2 | Cùng file · 175.2 GOODS_PROFIT shares document proof and historical signed cost; groups and filters, missing pickup cost N/A |
| F1 | `tests/unit/report-output.test.ts` · exports the complete immutable snapshot, with literal formula-like text and numeric VND |
| F2 | Cùng file · exports negative historical cost as a number and preserves SKU as text |
| V1 | `tests/unit/report-snapshot.test.ts` · keeps totals and signed series the same across pages and find, and freezes source choice |
| V2 | Cùng file · blocks another owner, rejects changed grants and expires at TTL |
| V3 | Cùng file · keeps unavailable amounts distinct from zero and rejects an oversized snapshot |
| V4 | Cùng file · ranks the snapshot independent of find/page and strips hidden money from rows, statistics and chart |
| V5 | `tests/e2e/report-workspace.spec.ts` · 171.7: only agreed report modes and filters, empty range, validation and chart share one live snapshot |
| V6 | Cùng file · 171.7: report navigation, zoom, transient failure and export retry preserve the current snapshot |
| T1 | `tests/unit/report-periods.test.ts` · tính theo ngày Việt Nam, kể cả khi qua năm mới |
| L1 | `tests/integration/stage-171-employee-report.test.ts` · 171.8 AC-EMP-34: employee rename and code change preserve seller ID/history, reports, export and inactive lookup |
| L2 | Cùng file · 171.8 report customer label uses the current name after a rename and keeps the old invoice snapshot |
| L3 | Cùng file · 172 AC-REPORT-014: customers sharing a name show their customer code in the filter and export |

Nguồn kết quả chạy: `docs/progress/stage-173-handoff.md` (8 PG mục tiêu lúc giao, E2E 11/11, integration 535 + 2 skip, UI 534/534; phần sửa review bổ sung E2/G1); `docs/progress/stage-174-handoff.md`, `docs/progress/stage-175-handoff.md` và CI của main sau các PR. Riêng 177.7 C17/C18 chạy thật trên PostgreSQL test riêng với 21 bộ chứng từ mẫu, 2/2 pass, exit 0, 14,22 giây; C19 Playwright mock API chạy 1/1 pass, 2,7 giây test (8,3 giây tổng), exit 0; kiểm payload và UI viewer, không thay thế PG thật. Không khẳng định từng test cũ được chạy riêng trong lượt audit; mã trên dẫn đến assertion cụ thể, không chỉ tên test.


## Kiểm thử mới chặng 179

PostgreSQL test cô lập, Fastify API thật: lần đầu đạt 6/6 (exit 0, 9,65 giây); mở rộng fixture đạt 7/7 (exit 0, 17,45 giây). UI mới đang chờ chạy chung. Không có deploy hoặc dữ liệu thật.

| Mã | File · tên test chính xác |
|---|---|
| C179A | `tests/integration/stage-179-party-reports.test.ts` · 179.3 customer return-only period: prior 500000, return 200000, inactive and no-event customers, historical cost and margin N/A |
| C179B | Cùng file · 179.3 customer sales: distinct ID, renamed inactive history, multiple units, exact net quantities, walk-in bucket and sale-date basis |
| C179C | Cùng file · 179.3 customer debt: opening invoice, actual payment allocation, booking deposit excluded from sales and signed canonical ledger |
| S179A | Cùng file · 179.4 supplier receipt 100000 paid 20000: draft exclusion, payment split, discount independent of purchase value |
| S179B | Cùng file · 179.4 supplier prior receipt 100000 current return 100000: cash refund 40000, debt offset 60000, signed report and canonical balance |
| S179C | Cùng file · 179.4 supplier zero-priced gift, odd whole receipt discount, different units and OR supplier filters |
| C179D | `tests/integration/stage-179-party-reports.test.ts` · 179.3 customer exchange 759000/39000/720000, shipping 30000 excluded and historic discount allocation |
| U179P | `tests/ui/stage-179-parties-report.spec.ts` · 179.3/4 customer signed Top 10 and supplier empty, N/A, zero, error and closed gates (đạt Chromium) |
| T179 | `tests/unit/report-periods.test.ts` · 179.1 Tuần này luôn từ thứ Hai đến Chủ nhật theo VN, giữ 7 ngày qua; `tests/ui/stage-179-report-filters.spec.ts` · 179.1/2/3/4: week boundaries and accent-free customer/supplier search keep distinct stable IDs |
| F179 | `tests/integration/stage-173-reports.test.ts` · 179.2/3/4: Admin lookup metadata by stable ID, old report payload and Staff scope unchanged; cùng file 173.1: Staff with daily report viewing cannot query, export or enumerate any of eleven Admin modes |

Bổ sung sau review 29/12/2026:

| Mã | File · tên test |
|---|---|
| R179A | `tests/ui/stage-179-report-states.spec.ts` · các test AC-RCUST-001, AC-RCUST-024, AC-RCUST-029 (API giả lập) |
| R179D | `tests/integration/stage-179-party-reports.test.ts` · 179.3 AC-RCUST-011: four customers total 13189300 minus 2235000 equals 10954300 |
| R179E | Cùng file · 179.3 AC-RCUST-014: sale stays on day A when paid on day B; booking, canceled booking and canceled delivery never count |

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC-RCUST-001 | Đạt | R179A; DEC-173-001 | Mặc định Bảng, Hôm nay, Bán hàng; đúng bốn nội dung. Cả bốn đều không có kênh bán, chi nhánh, đối tác, nhóm khách. |
| AC-RCUST-002 | Đạt | T179,C17,V5; DEC-179-001 | Tuần VN thứ Hai–CN 30/11–06/12, giữ kỳ 7 ngày qua; API cả 4 mode từ chối ngày đảo 422. |
| AC-RCUST-003 | Đạt | F179,T179,C179B | UI tìm mã, tên có/không dấu, SĐT, để trống và Khách lẻ; gửi đúng ID, API giới hạn Admin, bucket khách lẻ riêng. |
| AC-RCUST-004 | Đạt | C19 | Giữ ID khách khi thu gọn/mở sidebar và đổi CUSTOMER_SALES/GOODS/PROFIT; SKU chỉ gửi ở goods. |
| AC-RCUST-005 | Đạt | C179A,C179B | Hai khách trùng tên khác ID, khách đổi tên/ngừng vẫn lọc lịch sử; mã/hồ sơ liên kết theo ID, không tách dữ liệu. |
| AC-RCUST-006 | Đạt | M1,H1 | Khách lẻ một hàng riêng; trả nhanh không nguồn nằm cùng bucket, không giả seller/khách. |
| AC-RCUST-007 | Đạt | C179A | Kỳ trước 500.000, kỳ này chỉ trả 200.000; xuất hiện âm −200.000, khách không giao dịch bị loại. |
| AC-RCUST-008 | Đạt | C18 | 21 khách thực, Top10 theo doanh thu và tie mã; thứ hạng đúng trên toàn tập. |
| AC-RCUST-009 | Đạt | C179B | Top lợi nhuận trên đúng bốn đối tượng, không thêm dòng giả. |
| AC-RCUST-010 | Đạt | C179B,U179P | UI hover khách 0 và -200.000, lọc đúng khách âm, không export riêng chart. |
| AC-RCUST-011 | Đạt | R179D,U179P | Bốn khách: 13.189.300 − 2.235.000 = 10.954.300; có tên cửa hàng, kỳ, giờ lập. Bảng đủ năm cột của đặc tả, thêm cột Gần nhất của khung xem chung. |
| AC-RCUST-012 | Đạt | C18,C179B | 21 dòng qua hai trang, tổng đầy đủ; thứ tự có giá trị 500k, 300k, 100k, −200k giảm dần. |
| AC-RCUST-013 | Đạt | C179D,U1,M1 | Giá trị trả 759.000 hiển thị dương trong CUSTOMER_SALES, nguồn khách link đúng ID; khách lẻ một bucket và không tạo hồ sơ giả. |
| AC-RCUST-014 | Đạt | R179E | Bán ngày A 300.000, thu tiền ngày B: doanh thu chỉ ở ngày A trong ba nội dung. Phiếu đặt, phiếu đặt hủy và đơn giao hủy không tính. Dashboard có test riêng ở `stage170-dashboard.test.ts`. |
| AC-RCUST-015 | Đạt | C179A,C179D | Giá hiện tại đổi sau bán; giảm toàn phiếu 1 phân bổ 100.000/99.999, tổng 199.999 vẫn đúng trên hàng theo khách và bán hàng. |
| AC-RCUST-016 | Đạt | C179D,H2 | Đổi 759.000 lấy 39.000, hoàn 720.000; hai sự kiện 39.000 và 759.000, kỳ này thuần −720.000, không coi tiền hoàn là giá trị trả; nghiệp vụ theo DEC-175-001/002 và ADR 0024. |
| AC-RCUST-017 | Đạt | C179D,H1 | Cùng tập khách gồm đổi hàng và giao hàng 100k+30k phí: CUSTOMER_SALES/PROFIT/GOODS/SALES_TIME cùng −620.000, loại toàn bộ phí; H1 đối chiếu các view đã chốt. |
| AC-RCUST-018 | Đạt | C179A,C179B | DT thuần 1.000.000, giá vốn ròng 600.000, lợi nhuận 400.000, tỷ suất 40,00%; kỳ chỉ trả cho LN −120.000. |
| AC-RCUST-019 | Đạt | C179A | Nhập thêm thực tế với đơn giá khác, WAC hiện tại đổi; tiền hàng quá khứ 500k và hoàn giá vốn −80k theo nguồn 40k/đơn vị không đổi. |
| AC-RCUST-020 | Đạt | C179A,C179B,C179D,E1,C17 | Tỷ suất N/A khi thuần âm hoặc 0; giao hàng chưa xuất thiếu giá vốn, không giả 0; API từ chối CUSTOMER_PAYROLL 422. |
| AC-RCUST-021 | Đạt | C179C,D1,D2 | Nợ đầu 300k + tăng 500k − giảm 200k = 600k, đối chiếu ledger. |
| AC-RCUST-022 | Đạt | C179C | Một receipt 200k phân bổ hai hóa đơn 150k và chưa phân bổ 50k; chỉ giảm ledger 200k, không tính thêm phiếu thu. |
| AC-RCUST-023 | Đạt | C179C | Cọc 10k không tăng doanh thu; nợ theo ledger; phần chưa phân bổ 50k, hủy phiếu thu phục hồi 200k, không ghi đè. |
| AC-RCUST-024 | Đạt | C179C,R179A | Dư đầu −200.000 không phát sinh vẫn có dòng, giữ dấu; khách nợ 0 vẫn hiện. Không có nút thu nợ, QR, chiết khấu. |
| AC-RCUST-025 | Đạt | C179B | SKU Chai bán 4 trả 1, còn 3; khách, SKU, ĐVT, giá trị bán 400k trả 100k xuất đúng. |
| AC-RCUST-026 | Đạt | C179B | Cùng SKU Chai và Hộp factor 2, hai dòng riêng, không cộng lượng khác ĐVT, hàng inactive vẫn đúng tổng 500k. |
| AC-RCUST-027 | Đạt | C18,U1,C19,V6 | 21 khách CSV/XLSX đủ mã và numeric, PDF/in landscape từ snapshot cũ; bốn mode có test tổng xuất numeric, viewer dùng chung kiểm zoom/orientation và Top10 ẩn nút export (Booking) qua cùng renderer. |
| AC-RCUST-028 | Đạt | P1,U2 | Staff bị 403 tất cả 4 mode/(options), UI không vào khách; quyền Admin-only phủ dữ liệu nhạy cảm. |
| AC-RCUST-029 | Đạt | C18,R179A | Xuất báo cáo Khách ghi nhật ký đúng người, đúng bản; giao diện phân biệt rỗng, 0, N/A, lỗi 500 và 403. |
| AC-RCUST-030 | Đạt | C18 | Nguồn kho/hóa đơn/nợ/quỹ/hồ sơ không đổi khi lập và xuất CUSTOMER_SALES, trước/sau cả khi nguồn đã thay đổi. |

Tổng: 30 Đạt / 0 Hoãn / 0 Chưa đạt.
