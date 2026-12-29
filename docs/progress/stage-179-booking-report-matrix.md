# Chặng 179.2 · Ma trận báo cáo Đặt hàng (BE-25 / FE-22)

Đối chiếu đủ 42 AC/TC tại `docs-spec/06-testing/bao-cao/report-booking-ac-tc.md`. Kế thừa đúng bằng chứng trực tiếp đã chạy main từ ma trận 177.7, bổ sung fixture mẫu riêng 179.2. Không phải nghiệm thu chủ dự án; không tự đổi Schedule. Không dùng dữ liệu thật/deploy. DEC-173-001 giữ Bảng/Hôm nay, DEC-173-002 giữ giá trị đặt trước giảm toàn phiếu/không trừ cọc, DEC-179-001 tuần lịch VN, DEC-179-002 chỉ hoãn hai kiểu gộp.

## Bằng chứng

- B179: `tests/integration/stage-179-booking-report.test.ts` · **179.2 AC-RBOOK-07/08/09/10/13/15/35/36: stored X 200000 Y 300000, 100000 real deposit, future expected date, canceled and inactive historical seller**. Chạy real Fastify/PostgreSQL loopback *_test, 2/2 đạt trong tổng 15/15 ca tích hợp 173+179 (34,86 giây, exit 0).
- B179D: cùng file · **179.2 AC-RBOOK-32/36: allocating the same actual deposit to delivery keeps booking amount and quantity; report does not create money**. Đạt trong 15/15 ca tích hợp (34,86 giây, exit 0).
- U179: `tests/e2e/stage-179-booking-report.spec.ts` · **179.2 Booking UI: customer code/name/phone, walk-in choice, inactive seller and expected date with X 200000 Y 300000**. Đạt 14/14 nhóm E2E thật (42,2 giây); tăng assertion mã/tên/đơn vị/giá trị tooltip, riêng ca Booking 1/1 (4,8 giây).
- T179: `tests/unit/report-periods.test.ts` · **179.1 Tuần này luôn từ thứ Hai đến Chủ nhật theo VN, giữ 7 ngày qua** (5/5 unit); `tests/ui/stage-179-report-filters.spec.ts` · **179.1/2/3/4: week boundaries and accent-free customer/supplier search keep distinct stable IDs** (Chromium 5/5 lần cuối).
- F179: `tests/integration/stage-173-reports.test.ts` · **179.2/3/4: Admin lookup metadata by stable ID, old report payload and Staff scope unchanged** (15/15 PG)
- Mã còn lại giữ đúng tên test và nguồn đã chạy tại bảng bằng chứng của `docs/progress/stage-177-report-groups-matrix.md`.

## Ma trận

| Mã | Kết quả | Test/quyết định | Bằng chứng hoặc khoảng thiếu |
|---|---|---|---|
| AC-RBOOK-01 | Chưa đạt | U1 | Bảng/Hôm nay đúng DEC-173-001; chưa kiểm cả hai checkbox về mặc định. |
| AC-RBOOK-02 | Hoãn | C19,U1; DEC-179-002 | Điều kiện SKU/khách giữ nguyên khi đổi Bảng/Top10; gộp theo nhóm riêng Report hoãn theo quyết định. |
| AC-RBOOK-03 | Đạt | C19 | Thu gọn/mở sidebar, SKU và khách giữ nguyên trong payload thật của UI. |
| AC-RBOOK-04 | Đạt | C19,C17 | UI không kênh bán/chi nhánh/đối tác/nhóm khách; API strict từ chối bộ lọc kênh/chi nhánh, mode Booking theo DEC-173-001. |
| AC-RBOOK-05 | Đạt | T179; DEC-179-001 | Unit và Chromium chọn Tuần này 30/11–06/12/2026, giữ kỳ 7 ngày qua; API lọc theo khoảng, không tạo giao dịch tương lai. |
| AC-RBOOK-06 | Đạt | C17,V5 | Cả 11 mode trực tiếp từ chối ngày đảo 422; viewer chung không gửi lọc sai. |
| AC-RBOOK-07 | Đạt | B2,B179 | Có ngày giao 500.000 và null 300.000, toàn thời gian 800.000. |
| AC-RBOOK-08 | Đạt | B2,B179 | Phiếu OPEN chưa lập hóa đơn có ngày dự kiến giao tương lai; lọc theo đúng khoảng giao cho tổng 500.000. |
| AC-RBOOK-09 | Đạt | B1,B2,B179 | Lọc ngày giao tương lai loại phiếu DRAFT null, lọc ngày hôm nay cho 0 dòng. |
| AC-RBOOK-10 | Đạt | B1,B2,B179 | DRAFT, OPEN, COMPLETED được tính; hủy 600.000 bị loại. |
| AC-RBOOK-11 | Chưa đạt | B179; DEC-173-002 | Có phiếu hủy thật và không cộng vào nhu cầu. Bộ lọc báo cáo không có CANCELLED, nên chưa xem riêng lịch sử hủy; không mở mode mới hoặc thay đổi quy tắc. |
| AC-RBOOK-12 | Đạt | B179,U179,T179,F179 | API/Browse thật tìm mã/tên/SĐT, lọc ID 500.000, khách lẻ 300.000 riêng; Admin-only. |
| AC-RBOOK-13 | Đạt | B179 | Cùng phiếu X 200.000 và Y 300.000, cọc 100.000; lọc X đúng 200.000 một dòng. |
| AC-RBOOK-14 | Chưa đạt | B179 | Nhóm cha chứa nhóm con, chọn cả cha/con không đếm trùng; chưa có dữ liệu SKU đa nhóm (schema hiện một category_id). |
| AC-RBOOK-15 | Đạt | B179,U179 | Actor tạo khác seller; seller đã nghỉ vẫn chọn được và trả 500.000, hai dòng đúng ID. |
| AC-RBOOK-16 | Đạt | C19,C17 | UI không bật Loại hàng; chỉ Booking Goods theo quyết định, mode Booking Profit trực tiếp từ chối 422. |
| AC-RBOOK-17 | Hoãn | DEC-179-002 | Gộp theo sản phẩm/cùng loại nằm toàn bộ trong quyết định hoãn. |
| AC-RBOOK-18 | Chưa đạt | U1 | Chai/Hộp phân biệt; chưa test factor lịch sử cùng base. ADR không cộng đơn vị khác nhau. |
| AC-RBOOK-19 | Chưa đạt | U1 | Hai đơn vị tách chart, chưa thiếu factor ở nguồn. |
| AC-RBOOK-20 | Hoãn | DEC-179-002 | Bảo toàn tiền khi bật/tắt gộp; hai chế độ hoãn. |
| AC-RBOOK-21 | Hoãn | DEC-179-002 | Hai checkbox và phân cấp nhóm hoãn. |
| AC-RBOOK-22 | Hoãn | DEC-179-002 | Nhánh Chưa phân nhóm thuộc cây gộp theo nhóm hoãn. |
| AC-RBOOK-23 | Hoãn | DEC-179-002 | Quy tắc chọn nhóm đại diện khi gộp theo nhóm hoãn. |
| AC-RBOOK-24 | Đạt | C18 | 21 SKU cùng ĐVT, Top tiền và Top lượng 10, tie theo mã ổn định, không giới hạn tổng. |
| AC-RBOOK-25 | Đạt | U179,U1 | Top10 hai SKU hai nút; lọc X còn một nút, không pad lên 10, giá trị và SL đúng. |
| AC-RBOOK-26 | Đạt | U179 | Hover trên lượng/tiền X có mã, tên, 1 Chai và 200.000, đúng dữ liệu API thật. |
| AC-RBOOK-27 | Đạt | U1 | Top SL Chai và Hộp là vùng riêng, không xếp hạng lượng khác đơn vị, đúng DEC-173-002. |
| AC-RBOOK-28 | Hoãn | DEC-179-002 | Toggle gộp biểu đồ theo cùng loại thuộc phạm vi hoãn. |
| AC-RBOOK-29 | Đạt | B179,C18,V1 | Hai SKU cùng đơn vị, số dòng 2, SL 2, tổng 500.000; C18 đủ hai trang và tổng toàn tập không bị giới hạn. |
| AC-RBOOK-30 | Chưa đạt | U1 | Rowheader SKU có thật; không có test drill nhiều dòng và link có/không quyền. |
| AC-RBOOK-31 | Chưa đạt | — | Chưa mở tab POS chưa lưu rồi đối chiếu Booking. |
| AC-RBOOK-32 | Đạt | B2 | Phiếu completed hai dòng số lượng tương ứng một booking; tổng 3 Chai gồm completed 2 và draft 1, không nhân khi lập hóa đơn. |
| AC-RBOOK-33 | Đạt | B1 | 2×100.000 giảm dòng 10%=180.000, không trừ thêm giảm toàn phiếu 10.000. |
| AC-RBOOK-34 | Đạt | B1 | Giảm dòng 10% dùng giá 90.000×2=180.000, không trừ hai lần. |
| AC-RBOOK-35 | Đạt | B179 | Sau đổi giá bảng mẫu X 200.000 → 700.000, báo cáo vẫn 200.000 từ snapshot phiếu. |
| AC-RBOOK-36 | Đạt | B179,B179D | Cọc 100.000 phân bổ đúng hóa đơn 500.000, COD 400.000; báo cáo giữ X 200.000 và tổng 500.000, không tạo dòng tiền. |
| AC-RBOOK-37 | Đạt | C18 | Fingerprint bảng chứng từ, stock, quỹ, nợ, NCC, hồ sơ và giá vốn byte-identical khi lập/xem/phân trang và xuất CSV/XLSX/PDF/in. |
| AC-RBOOK-38 | Đạt | C18,C19 | 21 dòng aggregate của snapshot đúng phạm vi viewer đã chốt, đủ hai trang, tất cả mã trong CSV, dòng cuối XLSX và tổng numeric; chart Top10 ẩn xuất. Không đánh đồng với drill-down chứng từ (AC-RBOOK-30). |
| AC-RBOOK-39 | Đạt | C18 | Tạo thêm booking thật, hai trang và CSV snapshot cũ giữ nguyên; làm mới tăng đúng 10.000. |
| AC-RBOOK-40 | Đạt | P1,U2 | Staff query và options Booking 403, export snapshot Admin 404, deep link chỉ Cuối ngày. |
| AC-RBOOK-41 | Chưa đạt | C18,V6 | 4 định dạng mỗi lần có một audit actor/id/action; chưa direct double-click trên Booking (viewer chung có test nút bị khóa trong lúc export). |
| AC-RBOOK-42 | Chưa đạt | V3 | N/A khác 0 ở engine; còn thiếu đủ state UI Booking. |

**Tổng:** 26 Đạt / 7 Hoãn / 9 Chưa đạt, đủ 42 dòng.
**Kiểm tra ranh giới:** AC-RBOOK-11 không đạt do lịch sử hủy không được chọn riêng từ báo cáo; DEC-173-002 loại phiếu hủy khỏi nhu cầu. AC-RBOOK-14,18,19,30,31,41,42 còn khoảng thiếu như bảng, không suy diễn từ test cơ chế chung. Không thay đổi công thức tiền, tồn, nợ, giá vốn. Chỉ đề nghị nghiệm thu khi các tiêu chí còn lại được xử lý hoặc chủ dự án quyết định.
