# Chặng 179 · Ma trận báo cáo Nhà cung cấp (30 tiêu chí)

Phạm vi mã Schedule BE-28, FE-25, không tự nghiệm thu. Đối chiếu các tiêu chí trong docs-spec/06-testing/bao-cao/report-supplier-ac-tc.md. Bằng chứng đã có từ chặng 177 được giữ nguyên; chỉ nâng kết quả khi có kiểm thử trực tiếp đầy đủ. Không dùng dữ liệu thật hoặc triển khai.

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
| R179A | `tests/ui/stage-179-report-states.spec.ts` · test AC-RSUP-013/028 (API giả lập) |
| R179F | `tests/unit/report-output.test.ts` · 179.4 AC-RSUP-012: PDF/print page and spreadsheet of one supplier snapshot carry the same filter and total |

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC-RSUP-001 | Đạt | S179A,S179B,S179C | Bốn NCC độc lập (có thêm nguồn đổi giá vốn mẫu cho báo cáo khách), tổng 600.000 +100.000 +29.999 −100.000=629.999, count 4; OR hai NCC 129.999. |
| AC-RSUP-002 | Đạt | S179B | Kỳ trước nhập 100k, kỳ này trả 100k, thuần −100k; không cộng ngược về kỳ nhập. |
| AC-RSUP-003 | Đạt | S179A | Phiếu nhập tạm 100k: count 0, tổng 0 trước post. |
| AC-RSUP-004 | Đạt | S179A | Nhập 100.000 trả ngay 20.000: giá trị nhập 100.000, tăng nợ 100.000 giảm 20.000, ròng 80.000. |
| AC-RSUP-005 | Đạt | S179B | Trả 100.000, hoàn tiền 40.000, nợ ròng giảm 60.000, quỹ tăng đúng 40.000. |
| AC-RSUP-006 | Đạt | S179A | Hai lần thanh toán 10k/5k và giảm nợ chiết khấu 5k, giá nhập vẫn 100k. |
| AC-RSUP-007 | Đạt | S179C | Hàng tặng giá 0, SL nhập 3, tồn 3, giá trị 0 thật. |
| AC-RSUP-008 | Đạt | S179A | Ba khoản trả thực 20k/10k/5k cùng một NCC có một phiếu nhập; giá trị nhập 100k đúng một lần. |
| AC-RSUP-009 | Đạt | C18 | 21 NCC thực, Top10 giới hạn đúng, hai trang bảng và tổng đủ 21. |
| AC-RSUP-010 | Không áp dụng | S179B; DEC-179-005 | Phần mềm không có trạng thái ngừng cho nhà cung cấp. NCC có giao dịch cũ vẫn hiện trong báo cáo. |
| AC-RSUP-011 | Đạt | N2,P1 | Snapshot dòng trùng/thiếu giữ lượng, tiền N/A, không giả 0; Staff 403. |
| AC-RSUP-012 | Đạt | S179C,C18,R179F | Trang PDF/in và Excel của cùng một bản có đúng tên NCC đang lọc, kỳ và tổng 29.999; bản không bị đổi. C18 tạo PDF thật. |
| AC-RSUP-013 | Đạt | R179A; DEC-173-001 | Mặc định Bảng, Hôm nay, Nhập hàng; không có nhóm NCC, chi nhánh. |
| AC-RSUP-014 | Đạt | C17,V5 | Tất cả 3 mode NCC từ chối ngày đảo 422; viewer chung không gửi lọc sai. |
| AC-RSUP-015 | Đạt | T179; DEC-179-001 | Kỳ Tuần này 30/11–06/12 theo VN, giữ 7 ngày qua; unit kiểm thứ Hai, CN, giao năm. |
| AC-RSUP-016 | Đạt | S179C | OR hai NCC 129.999, tất cả 29.999, lọc cùng hai ID kỳ trước 0; AND theo kỳ. |
| AC-RSUP-017 | Đạt | F179,T179 | UI tìm mã/tên có và không dấu/điện thoại, chọn đúng ID; API metadata chỉ mode NCC/Admin, Staff 403. |
| AC-RSUP-018 | Đạt | C19,C18 | Chọn NCC rồi thu gọn/mở và đổi mode PURCHASES→GOODS giữ ID, bảng 21 NCC đủ hai trang, Top10 không giới hạn tổng. |
| AC-RSUP-019 | Đạt | S179C,C18 | Hai NCC cùng giá 29.999; Top10 đúng 2, không pad, tie theo mã và so sánh ID; C18 kiểm trên 21 NCC. |
| AC-RSUP-020 | Đạt | S179B | Kỳ chỉ có trả, giá trị trả dương 100.000, nhập thuần âm −100.000. |
| AC-RSUP-021 | Đạt | D1,N1 | Đầu 16k, giảm 3k, còn 13k khớp hồ sơ; nhập 74k−trả 37k−thu 10k còn 27k không đếm thêm phiếu chi. |
| AC-RSUP-022 | Đạt | S179B,D1; DEC-179-005 | Số dư đầu 60.000 không phát sinh vẫn có dòng. Vế "ngừng hoạt động" không áp dụng. |
| AC-RSUP-023 | Đạt | S179B | Ledger giảm 100k tăng 40k hoàn, ròng giảm 60k; số dư đầu 60k→0 và quỹ +40k. |
| AC-RSUP-024 | Đạt | S179C | Hai ĐVT cùng SKU factor 1/2, hai dòng riêng với SL 1, tồn base 3, tiền 10.000 + 19.999. |
| AC-RSUP-025 | Đạt | C18,V2,P1 | Snapshot NCC thật; logout hợp lệ xóa quyền truy cập session, GET/export trả 401; Staff không sở hữu 404. Owner duy nhất được DB bảo vệ, không thử hạ role bằng cách vô hiệu guard. |
| AC-RSUP-026 | Đạt | C18 | Tên NCC dạng =HYPERLINK hiển thị literal có dấu nháy, không ô <f>; mã text/tiền tổng numeric trong workbook thật. |
| AC-RSUP-027 | Đạt | N2,V3,U179P | API N/A khác 0; UI rỗng, nguồn thiếu N/A, 0, lỗi API phân biệt rõ. |
| AC-RSUP-028 | Đạt | R179A; DEC-173-001 | Đúng ba nội dung đã chốt mở; cả ba đều không hiện điều khiển ngoài phạm vi. |
| AC-RSUP-029 | Đạt | C18 | Fingerprint nguồn kho, nợ, tiền, receipt/return, NCC, giá vốn giữ nguyên trước/sau lập/xem/xuất/in thật. |
| AC-RSUP-030 | Đạt | S179C | Giảm toàn phiếu 1 trên 30.000 chia lẻ 10.000/19.999, tổng 29.999 khớp nhập hàng và hàng hóa. |

Tổng: 29 Đạt / 1 Không áp dụng / 0 Hoãn / 0 Chưa đạt.
