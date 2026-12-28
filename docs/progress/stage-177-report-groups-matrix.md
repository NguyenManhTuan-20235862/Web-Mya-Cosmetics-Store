# Chặng 177.7 · Ma trận bốn nhóm báo cáo chặng 173

## Phạm vi và cách đánh giá

Đối chiếu từng AC/TC trong bốn file `docs-spec/06-testing/bao-cao/report-{booking,customer,supplier,employee}-ac-tc.md` tại main `3fd99c2` (sau PR 106/108/110), với test và handoff 173–175. Đây là **rà soát bằng chứng kỹ thuật đã có và kiểm thử bổ sung 177.7**, không phải nghiệm thu chủ dự án, UAT hay triển khai. Không đổi Schedule. Chưa sử dụng bằng chứng từ nhánh 176 về ngày đặt độc lập, ngày giao dự kiến trên phiếu chưa chuyển, tách/gộp phiếu. Các mục chưa chứng minh đầy đủ để Chưa đạt, kể cả có chức năng hoặc test một phần. Với cơ chế viewer dùng chung, test unit/engine chỉ là bằng chứng trực tiếp của cơ chế đó, không thay thế test luồng nghiệp vụ riêng. Chữ Đạt nghĩa là bằng chứng trực tiếp đủ cho tiêu chí theo quyết định hiện hành; không bắt buộc số liệu fixture phải đúng từng con số trong ảnh nếu phép tính tương đương được kiểm đủ.

ADR 0017 DEC-173-001/002: Admin-only, Bảng/Hôm nay thay mặc định Chart/Tuần này cũ, Top 10, xuất/in chung snapshot, không kênh/chi nhánh. Ngày nghiệp vụ VN; nhóm theo ID × SKU × đơn vị, không cộng đơn vị khác nhau. Giữ ẩn nghiệp vụ chưa chốt. DEC-175-001/002 và ADR 0024: mở đổi hàng/trả nhanh ở phạm vi đã duyệt, dùng giá vốn lịch sử, hàng hỏng không hoàn vốn và không tự gán seller trả nhanh. Không suy rộng việc hoãn: chỉ Hoãn khi quyết định rõ ràng; tiêu chí yêu cầu kiểm gate thì đánh giá kết quả gate, không tự Hoãn.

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


## Đặt hàng (42 tiêu chí)

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC-RBOOK-01 | Chưa đạt | U1 | Bảng/Hôm nay đúng DEC-173-001; chưa kiểm cả hai checkbox về mặc định. |
| AC-RBOOK-02 | Chưa đạt | C19,U1 | SKU và khách giữ khi đổi Top10/Bảng; checkbox gộp nhóm riêng Report chưa được hỗ trợ/kiểm. |
| AC-RBOOK-03 | Đạt | C19 | Thu gọn/mở sidebar, SKU và khách giữ nguyên trong payload thật của UI. |
| AC-RBOOK-04 | Đạt | C19,C17 | UI không kênh bán/chi nhánh/đối tác/nhóm khách; API strict từ chối bộ lọc kênh/chi nhánh, mode Booking theo DEC-173-001. |
| AC-RBOOK-05 | Chưa đạt | T1 | Giờ VN có test; Tuần đang kiểm 7 ngày lùi, không phải thứ Hai–CN theo tiêu chí. |
| AC-RBOOK-06 | Đạt | C17,V5 | Cả 11 mode trực tiếp từ chối ngày đảo 422; viewer chung không gửi lọc sai. |
| AC-RBOOK-07 | Đạt | B2 | Tổng 15.000 khi không giới hạn giao gồm hai phiếu, có giao 10.000 và chưa có giao 5.000. |
| AC-RBOOK-08 | Chưa đạt | B2 | Lọc tương lai phiếu đã có shipment đạt; chưa có ngày dự kiến của phiếu chưa chuyển (176). |
| AC-RBOOK-09 | Đạt | B1, B2 | Khoảng giao cụ thể loại draft null; chỉ còn 10.000. |
| AC-RBOOK-10 | Đạt | B1, B2 | DRAFT và COMPLETED được tính; hủy bị loại theo DEC-173-002. |
| AC-RBOOK-11 | Chưa đạt | B1 | Hủy loại, chưa test chọn riêng canceled để xem lịch sử. |
| AC-RBOOK-12 | Chưa đạt | B2, U1 | Lọc ID và chọn khách có thật; thiếu tìm mã/tên/SĐT và Khách lẻ riêng cho Booking. |
| AC-RBOOK-13 | Chưa đạt | B2, G1 | SKU/name không dấu lọc được; thiếu fixture một phiếu X/Y chỉ tính X. |
| AC-RBOOK-14 | Chưa đạt | B2 | Nhóm ID có lọc; chưa kiểm cha/con và SKU đa nhóm. |
| AC-RBOOK-15 | Chưa đạt | B2 | Người nhận đặt ID và filter options có test, chưa inactive và khác creator. |
| AC-RBOOK-16 | Đạt | C19,C17 | UI không bật Loại hàng; chỉ Booking Goods theo quyết định, mode Booking Profit trực tiếp từ chối 422. |
| AC-RBOOK-17 | Chưa đạt | — | Thiếu fixture variant cùng Product và Product khác trùng tên. |
| AC-RBOOK-18 | Chưa đạt | U1 | Chai/Hộp phân biệt; chưa test factor lịch sử cùng base. ADR không cộng đơn vị khác nhau. |
| AC-RBOOK-19 | Chưa đạt | U1 | Hai đơn vị tách chart, chưa thiếu factor ở nguồn. |
| AC-RBOOK-20 | Chưa đạt | — | Chưa so sánh tiền khi toggle gộp. |
| AC-RBOOK-21 | Chưa đạt | — | Chưa kiểm hai checkbox và cây phân nhóm/phiếu. |
| AC-RBOOK-22 | Chưa đạt | — | Chưa kiểm SKU chưa gán nhóm. |
| AC-RBOOK-23 | Chưa đạt | — | Chưa test SKU đa nhóm không nhân tổng/báo dependency. |
| AC-RBOOK-24 | Đạt | C18 | 21 SKU cùng ĐVT, Top tiền và Top lượng 10, tie theo mã ổn định, không giới hạn tổng. |
| AC-RBOOK-25 | Chưa đạt | U1 | Hai nhóm đơn vị có hiển thị; không đếm thanh, chưa chứng minh không pad. |
| AC-RBOOK-26 | Chưa đạt | U1 | Focus đọc 2 Chai; chưa kiểm đủ mã/tên/ĐVT/giá trị trong tooltip. |
| AC-RBOOK-27 | Đạt | U1 | Top SL Chai và Hộp là vùng riêng, không xếp hạng lượng khác đơn vị, đúng DEC-173-002. |
| AC-RBOOK-28 | Chưa đạt | — | Chưa kiểm toggle chart gộp. |
| AC-RBOOK-29 | Chưa đạt | B2, V1 | Tổng 15.000 và SL 3 đúng; chưa nhiều SKU phân trang cùng đơn vị. |
| AC-RBOOK-30 | Chưa đạt | U1 | Rowheader SKU có thật; không có test drill nhiều dòng và link có/không quyền. |
| AC-RBOOK-31 | Chưa đạt | — | Chưa mở tab POS chưa lưu rồi đối chiếu Booking. |
| AC-RBOOK-32 | Đạt | B2 | Phiếu completed hai dòng số lượng tương ứng một booking; tổng 3 Chai gồm completed 2 và draft 1, không nhân khi lập hóa đơn. |
| AC-RBOOK-33 | Đạt | B1 | 2×100.000 giảm dòng 10%=180.000, không trừ thêm giảm toàn phiếu 10.000. |
| AC-RBOOK-34 | Đạt | B1 | Giảm dòng 10% dùng giá 90.000×2=180.000, không trừ hai lần. |
| AC-RBOOK-35 | Chưa đạt | — | Chưa đổi bảng giá sau lưu phiếu. |
| AC-RBOOK-36 | Chưa đạt | B1 | Giá trị trước giảm toàn phiếu đúng; không có fixture cọc và phân bổ invoice. |
| AC-RBOOK-37 | Đạt | C18 | Fingerprint bảng chứng từ, stock, quỹ, nợ, NCC, hồ sơ và giá vốn byte-identical khi lập/xem/phân trang và xuất CSV/XLSX/PDF/in. |
| AC-RBOOK-38 | Đạt | C18,C19 | 21 dòng aggregate của snapshot đúng phạm vi viewer đã chốt, đủ hai trang, tất cả mã trong CSV, dòng cuối XLSX và tổng numeric; chart Top10 ẩn xuất. Không đánh đồng với drill-down chứng từ (AC-RBOOK-30). |
| AC-RBOOK-39 | Đạt | C18 | Tạo thêm booking thật, hai trang và CSV snapshot cũ giữ nguyên; làm mới tăng đúng 10.000. |
| AC-RBOOK-40 | Đạt | P1,U2 | Staff query và options Booking 403, export snapshot Admin 404, deep link chỉ Cuối ngày. |
| AC-RBOOK-41 | Chưa đạt | C18,V6 | 4 định dạng mỗi lần có một audit actor/id/action; chưa direct double-click trên Booking (viewer chung có test nút bị khóa trong lúc export). |
| AC-RBOOK-42 | Chưa đạt | V3 | N/A khác 0 ở engine; còn thiếu đủ state UI Booking. |

## Khách hàng (30 tiêu chí)

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC-RCUST-001 | Chưa đạt | U1,C19 | Mặc định Bảng và Bán hàng theo DEC-173-001, bốn mode được lập; các gate ngoài scope có kiểm, chưa đủ từng gate legacy. |
| AC-RCUST-002 | Chưa đạt | T1,V5 | Kỳ VN nhưng tuần rolling 7 ngày, không phải thứ Hai–CN; chặn khoảng sai ở Bán hàng. |
| AC-RCUST-003 | Chưa đạt | M1,L2,L3 | Khách lẻ một bucket và nhãn trùng/đổi tên; chưa tìm đủ mã/tên không dấu/SĐT trên report mới. |
| AC-RCUST-004 | Đạt | C19 | Giữ ID khách khi thu gọn/mở sidebar và đổi CUSTOMER_SALES/GOODS/PROFIT; SKU chỉ gửi ở goods. |
| AC-RCUST-005 | Chưa đạt | L2,L3 | Nhãn report cũ đổi tên và mã phân biệt trùng; chưa kiểm riêng CUSTOMER_* cả inactive lịch sử. |
| AC-RCUST-006 | Đạt | M1,H1 | Khách lẻ một hàng riêng; trả nhanh không nguồn nằm cùng bucket, không giả seller/khách. |
| AC-RCUST-007 | Chưa đạt | H1 | Trả nhanh làm bucket Khách lẻ âm; thiếu khách định danh chỉ trả và khách không phát sinh. |
| AC-RCUST-008 | Đạt | C18 | 21 khách thực, Top10 theo doanh thu và tie mã; thứ hạng đúng trên toàn tập. |
| AC-RCUST-009 | Chưa đạt | U1 | Top lợi nhuận có thật, chưa kiểm không pad bốn khách. |
| AC-RCUST-010 | Chưa đạt | U1,H1 | Top LN khách, giá trị trả nhanh âm; thiếu hover 0/âm, đổi lọc và ẩn export chart. |
| AC-RCUST-011 | Chưa đạt | M1,U1 | Thuần đúng 200.000 và link khách; chưa assert đủ 5 cột/ngày lập/kỳ/shop. |
| AC-RCUST-012 | Chưa đạt | C18 | 21 khách qua hai trang, tổng đủ và không bị Top10 giới hạn; chưa assert thứ tự bảng giảm dần khi có giá trị khác nhau. |
| AC-RCUST-013 | Chưa đạt | U1,H2 | Link hồ sơ đúng ID và hoàn đổi thật; chưa assertion hàng trả 759k dương ở CUSTOMER_SALES. |
| AC-RCUST-014 | Chưa đạt | — | Chưa test riêng ngày A/B với phiếu đặt/hủy trong báo cáo Khách. |
| AC-RCUST-015 | Chưa đạt | S1 | Snapshot giảm giá chứng từ có test; chưa thay giá danh mục và kiểm CUSTOMER_*. |
| AC-RCUST-016 | Chưa đạt | H1,H2 | 13 view đồng tổng, chứng từ 759k/39k/720k thật; chưa assert riêng dòng khách có giá trị trả 759k/không coi 720k là trả. |
| AC-RCUST-017 | Chưa đạt | M1,E1,H1 | Cùng tổng net, có delivery 10k+3k phí; chưa đối chiếu ba view đúng cùng tập chứa ship bằng giá trị kỳ đã biết. |
| AC-RCUST-018 | Chưa đạt | M1,H1 | Cost 80.000/LN120.000 và đối chiếu, chưa assert tỷ suất 40% và âm trong mode khách. |
| AC-RCUST-019 | Chưa đạt | S2,H1 | Goods dùng cost lịch sử sau đổi vốn, cost các view khớp; chưa riêng assertion cost KH sau đổi giá nguồn cùng fixture. |
| AC-RCUST-020 | Chưa đạt | E1,S2 | N/A cost thiếu/đơn giao chờ có test; chưa tỷ suất net<=0 và payroll gate riêng khách. |
| AC-RCUST-021 | Đạt | D1,D2,M1 | Đầu 20.000 trước kỳ, thu 5.000 còn 15.000, nguồn ledger khớp; tăng/giảm 200.000/300.000 trong kỳ ở M1; thiếu nguồn N/A ở D2. |
| AC-RCUST-022 | Chưa đạt | D1 | Thu nợ một biến động 5.000 được đối chiếu; thiếu invoice/receipt/payment allocation đồng thời. |
| AC-RCUST-023 | Chưa đạt | D2 | Nguồn không cân bị N/A; chưa fixture cọc, chưa phân bổ và hủy ledger. |
| AC-RCUST-024 | Chưa đạt | D1,D2 | Dư đầu không phát sinh và 0 hợp lệ; chưa dư âm/3 nút ngoài scope. |
| AC-RCUST-025 | Chưa đạt | M1,H1 | Net tiền đúng, CUSTOMER_GOODS bằng net; chưa assert SL 4−1 và dòng khách/SKU/ĐVT. |
| AC-RCUST-026 | Chưa đạt | U1 | Có 2 ĐVT không cộng chung, chưa factor hoặc inactive hàng. |
| AC-RCUST-027 | Đạt | C18,U1,C19,V6 | 21 khách CSV/XLSX đủ mã và numeric, PDF/in landscape từ snapshot cũ; bốn mode có test tổng xuất numeric, viewer dùng chung kiểm zoom/orientation và Top10 ẩn nút export (Booking) qua cùng renderer. |
| AC-RCUST-028 | Đạt | P1,U2 | Staff bị 403 tất cả 4 mode/(options), UI không vào khách; quyền Admin-only phủ dữ liệu nhạy cảm. |
| AC-RCUST-029 | Chưa đạt | D2,V3,V6 | Phân biệt nguồn thiếu và zero, viewer có Error; chưa audit riêng file khách và mọi trạng thái UI. |
| AC-RCUST-030 | Đạt | C18 | Nguồn kho/hóa đơn/nợ/quỹ/hồ sơ không đổi khi lập và xuất CUSTOMER_SALES, trước/sau cả khi nguồn đã thay đổi. |

## Nhà cung cấp (30 tiêu chí)

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC-RSUP-001 | Chưa đạt | N1,U1 | Giá trị nhập−trả 37k và NCC 60k quan sát thật, chưa fixture nhiều NCC kiểm count/tổng chung. |
| AC-RSUP-002 | Chưa đạt | N1 | Nhập/trả cùng kỳ đúng; chưa trả khác kỳ âm. |
| AC-RSUP-003 | Chưa đạt | — | Chưa fixture phiếu nhập tạm chưa post. |
| AC-RSUP-004 | Chưa đạt | N1 | Nhập 74k, trả 37k, thanh toán 10k không đổi giá trị; chưa thanh toán 20k ngay khi post 100k. |
| AC-RSUP-005 | Chưa đạt | N1 | Trả NCC giảm nợ; chưa vừa hoàn tiền mặt vừa cấn nợ. |
| AC-RSUP-006 | Chưa đạt | N1 | Thanh toán không đổi nhập; chưa điều chỉnh/chiết khấu cụ thể. |
| AC-RSUP-007 | Chưa đạt | — | Chưa SKU tặng đơn giá 0 và SL tăng. |
| AC-RSUP-008 | Chưa đạt | N1 | Một payment riêng, chưa nhiều khoản cùng phiếu. |
| AC-RSUP-009 | Đạt | C18 | 21 NCC thực, Top10 giới hạn đúng, hai trang bảng và tổng đủ 21. |
| AC-RSUP-010 | Chưa đạt | — | Chưa NCC inactive trong báo cáo. |
| AC-RSUP-011 | Đạt | N2,P1 | Snapshot dòng trùng/thiếu giữ lượng, tiền N/A, không giả 0; Staff 403. |
| AC-RSUP-012 | Chưa đạt | C18,X1 | Snapshot giữ hai trang, CSV không đổi, đủ tổng và không mutation; chưa assert nhãn bộ lọc NCC cùng file. |
| AC-RSUP-013 | Chưa đạt | U1,C19 | Bảng/Nhập hàng theo DEC-173-001 và ba mode; kỳ dùng chung mặc định hôm nay, kênh/chi nhánh không có. Chưa kiểm đủ gate Nhóm legacy riêng NCC. |
| AC-RSUP-014 | Đạt | C17,V5 | Tất cả 3 mode NCC từ chối ngày đảo 422; viewer chung không gửi lọc sai. |
| AC-RSUP-015 | Chưa đạt | T1 | VN có kiểm; tuần rolling 7 ngày không đúng tuần thứ Hai của fixture. |
| AC-RSUP-016 | Chưa đạt | N1,D1 | Lọc một ID/period đúng; thiếu hai NCC OR và AND kỳ. |
| AC-RSUP-017 | Chưa đạt | U1 | NCC link đúng ID, thiếu search mã/tên không dấu/điện thoại. |
| AC-RSUP-018 | Đạt | C19,C18 | Chọn NCC rồi thu gọn/mở và đổi mode PURCHASES→GOODS giữ ID, bảng 21 NCC đủ hai trang, Top10 không giới hạn tổng. |
| AC-RSUP-019 | Chưa đạt | C18 | Tie mã/ID Top10 đúng trên 21 NCC thực, chưa fixture dưới 10 để kiểm không pad. |
| AC-RSUP-020 | Chưa đạt | N1 | Trả dương trong cùng kỳ; chưa kỳ chỉ trả cho thuần âm. |
| AC-RSUP-021 | Đạt | D1,N1 | Đầu 16k, giảm 3k, còn 13k khớp hồ sơ; nhập 74k−trả 37k−thu 10k còn 27k không đếm thêm phiếu chi. |
| AC-RSUP-022 | Chưa đạt | D1 | Dư đầu không phát sinh hiện; chưa NCC inactive có dư. |
| AC-RSUP-023 | Chưa đạt | N1 | Trả 37k và giảm ledger; chưa hoàn 40k/cấn 60k trong cùng return. |
| AC-RSUP-024 | Chưa đạt | N2,U1 | Không nhân bản lượng khi snapshot trùng/thiếu và có hai đơn vị, chưa cùng SKU hai factor lịch sử. |
| AC-RSUP-025 | Đạt | C18,V2,P1 | Snapshot NCC thật; logout hợp lệ xóa quyền truy cập session, GET/export trả 401; Staff không sở hữu 404. Owner duy nhất được DB bảo vệ, không thử hạ role bằng cách vô hiệu guard. |
| AC-RSUP-026 | Đạt | C18 | Tên NCC dạng =HYPERLINK hiển thị literal có dấu nháy, không ô <f>; mã text/tiền tổng numeric trong workbook thật. |
| AC-RSUP-027 | Chưa đạt | N2,V3 | N/A khác giá trị thật, chưa Empty và Error UI NCC. |
| AC-RSUP-028 | Chưa đạt | — | Gate mode chưa có ảnh giữ ẩn theo DEC-173-001, chưa assert trực tiếp hai mode. |
| AC-RSUP-029 | Đạt | C18 | Fingerprint nguồn kho, nợ, tiền, receipt/return, NCC, giá vốn giữ nguyên trước/sau lập/xem/xuất/in thật. |
| AC-RSUP-030 | Chưa đạt | — | Chưa giảm toàn phiếu nhập dư làm tròn trong báo cáo NCC. |

## Nhân viên (26 tiêu chí)

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC/TC-REMP-01 | Đạt | C19,U1 | Khi chuyển nhóm mặc định EMPLOYEE_SALES và Bảng, kỳ Hôm nay dùng chung (mặc định cũ đổi theo DEC-173-001). |
| AC/TC-REMP-02 | Chưa đạt | M1,E1 | Tổng 200k, tách theo seller; chưa fixture hai dòng tổng bán và trả riêng với phép tính yêu cầu. |
| AC/TC-REMP-03 | Chưa đạt | U1 | Top chart kiểm KH và Booking; chưa hover tiền hai NV. |
| AC/TC-REMP-04 | Đạt | E1 | A bán 10k trả 10k bởi Admin, A=0, B bán 10k giữ nguyên. |
| AC/TC-REMP-05 | Chưa đạt | — | Chưa trả khác kỳ trong EMPLOYEE_SALES. |
| AC/TC-REMP-06 | Chưa đạt | — | Chưa nhiều payment trên invoice và đối chiếu seller net. |
| AC/TC-REMP-07 | Chưa đạt | — | Chưa thu nợ/COD sau bán và net seller trước sau. |
| AC/TC-REMP-08 | Chưa đạt | S1 | Delivery cancel bị loại ở SALES_DISCOUNTS; chưa cả booking/draft/cancel EMPLOYEE_SALES. |
| AC/TC-REMP-09 | Đạt | E1,S1,E2 | Hai NV trùng tên hai mã/ID riêng, alias giữ rows; account trước/sau link gộp đúng một ID. |
| AC/TC-REMP-10 | Chưa đạt | L1,E2 | Inactive lọc qua báo cáo cũ và options; chưa nghỉ việc rồi EMPLOYEE_SALES/PROFIT/GOODS riêng. |
| AC/TC-REMP-11 | Đạt | H1 | Trả nhanh không invoice nguồn hiển thị Chưa xác định, giá trị trả đúng, không tự gán actor. |
| AC/TC-REMP-12 | Đạt | C18 | 21 nhân viên thật, Top 10 đúng, 2 trang và tổng đủ 21. |
| AC/TC-REMP-13 | Chưa đạt | H1 | Seller Chưa xác định âm do trả nhanh; chưa trục âm UI NV. |
| AC/TC-REMP-14 | Chưa đạt | V5 | Empty viewer Bán hàng, chưa EMPLOYEE_* trực tiếp. |
| AC/TC-REMP-15 | Chưa đạt | — | Chưa race response cũ/mới riêng NV. |
| AC/TC-REMP-16 | Chưa đạt | S1 | Chiết khấu nguồn không lặp và alias thống nhất; chưa assert tiền phân bổ net theo NV dựa hóa đơn giảm dòng/toàn phiếu. |
| AC/TC-REMP-17 | Đạt | E1,S2 | EMPLOYEE_PROFIT có cost/LN/tỷ suất null khi giao chưa lấy, N/A có giải thích. |
| AC/TC-REMP-18 | Chưa đạt | E1 | A net=0 có dòng sales; chưa kiểm tỷ suất với net 0/âm biết cost ở mode profit. |
| AC/TC-REMP-19 | Chưa đạt | H3,H1 | Hàng hỏng không hoàn cost ở nguồn, đồng cost/LN 13 view; chưa riêng dòng seller trên fixture hàng hỏng. |
| AC/TC-REMP-20 | Chưa đạt | U1 | Hai ĐVT thử và chart Booking riêng; chưa SL EMPLOYEE_GOODS không cộng khác đơn vị. |
| AC/TC-REMP-21 | Đạt | P1,U2 | Staff kể cả được xem Daily của người khác không vào mọi mode Nhân viên. |
| AC/TC-REMP-22 | Đạt | P1,U2 | Admin-only, Staff không truy vấn/enum/đọc file Nhân viên, không thấy tooltip vì UI không mở. |
| AC/TC-REMP-23 | Đạt | C18,X1 | 21 dòng snapshot, CSV/XLSX đủ mã và tổng numeric; PDF/in tạo đúng file cùng snapshot; ghi nhận thêm sale không đổi file/page cũ. |
| AC/TC-REMP-24 | Chưa đạt | — | Chưa cancel hộp thoại in report NV rồi so sánh nguồn. |
| AC/TC-REMP-25 | Đạt | C18 | Fingerprint nguồn kho/tiền/nợ/chứng từ/hồ sơ không đổi khi đọc/lọc snapshot và xuất. |
| AC/TC-REMP-26 | Chưa đạt | V3,V6 | Viewer phân biệt N/A/0 và lỗi retry; chưa UI NV 403/Error/0 đầy đủ. |

## Tổng hợp

| Nhóm | Tổng | Đạt | Chưa đạt | Hoãn |
|---|---:|---:|---:|---:|
| Đặt hàng | 42 | 16 | 26 | 0 |
| Khách hàng | 30 | 7 | 23 | 0 |
| Nhà cung cấp | 30 | 8 | 22 | 0 |
| Nhân viên | 26 | 10 | 16 | 0 |
| **Tổng** | **128** | **41** | **87** | **0** |

Ưu tiên kiểm tiếp: 176 tích hợp ngày đặt/ngày giao độc lập (RBOOK-05/08; thêm phép thử filter ngày đặt/giao AND, cả phiếu chưa chuyển) và trạng thái/tách/gộp; kiểm lệch tuần thứ Hai–CN với kỳ rolling 7 ngày ở T1, không gộp thay đổi mặc định Hôm nay thành thay đổi định nghĩa tuần; đối soát riêng các khoản thu/COD/cọc/giảm tiền và lịch sử kỳ trả của 4 nhóm; bổ sung chứng cứ UI filter/search/Top10/tie/drill-down, state, revoke và snapshot/export nhiều trang; chụp nguồn trước/sau đọc/in/xuất. Không nâng trạng thái khi mới dựa vào logic code hoặc test report khác. Bàn giao chủ dự án quyết định các khác biệt legacy (gộp/đơn vị, tuần và chế độ chart), không thay đổi công thức kho/quỹ/nợ hoặc quyền trong lượt audit.
