# SCR-REPORT-002 — Báo cáo bán hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**MOD-REPORT · Functional Baseline v1.0 giới hạn · 05/12/2026**

100/100 quyết định đã duyệt; 4 ảnh; 13 ảnh bổ sung Pending. 5/5 mối quan tâm thuộc phạm vi chức năng, nhưng chỉ Thời gian có ảnh ở cả hai chế độ. Không production-ready, chưa có test ứng dụng. Bảng giá Pending; không bật trước khi đóng hợp đồng.

## 1. Mục tiêu, phạm vi, actor

Admin và Staff có quyền xem, đối chiếu và xuất dữ liệu bán hàng. Menu Báo cáo → Bán hàng, route kỹ thuật chưa chốt. Tách quyền xem doanh thu, giá vốn, lợi nhuận, phạm vi nhân viên và in/xuất. Không tạo/sửa/hủy chứng từ. Không báo cáo kênh bán, không báo cáo tài chính riêng, không banner, không xuất hình biểu đồ, không chi nhánh, không khôi phục nhóm khách, đối tác giao hàng, ví điện tử hay payroll. Giữ nguyên dữ liệu lịch sử và nguồn hạch toán.

## 2. Bố cục và state

| Khu vực | Thành phần và trạng thái |
|---|---|
| Header | Tiêu đề Báo cáo bán hàng; tên shop trong báo cáo; kỳ, mối quan tâm, cơ sở ngày, thời điểm lập |
| Sidebar | Biểu đồ/Báo cáo; mặc định Biểu đồ; chọn mối quan tâm mặc định Thời gian; ngày; phương thức bán; Bảng giá Pending (ẩn hoặc hiện không tương tác có nhãn, thiết kế cuối chưa chốt); thu gọn/mở lại |
| Chart | Vùng biểu đồ và tooltip; không xuất ảnh/file riêng |
| Report | Xuất tất cả, hướng giấy dọc/ngang, viewer dùng chung, tổng và bảng chi tiết; mặc định dọc theo Viewer |
| Trạng thái | Loading, Empty, Error, Forbidden; phân biệt 0 với N/A; dữ liệu thiếu có cảnh báo |

Đổi mode giữ bộ lọc hợp lệ và snapshot dữ liệu; đổi hướng, zoom, mở rộng, thu sidebar không đổi tổng. Đổi kỳ/mối quan tâm/cơ sở ngày tạo truy vấn mới. Làm mới đọc snapshot mới; không ghi nguồn. Nếu lỗi truy vấn không gắn nhãn bộ lọc mới cho dữ liệu cũ. Không lưu report thành hồ sơ nghiệp vụ. Chi tiết UX như debounce, thời hạn snapshot, reset trang 1 là thiết kế đề xuất, chưa chốt kỹ thuật.

## 3. Bộ lọc

| Trường | Default | Quy tắc |
|---|---|---|
| Mối quan tâm | Thời gian | Chọn một: Thời gian, Lợi nhuận, Giảm giá HĐ, Trả hàng, Nhân viên |
| Thời gian | Tuần này | Hôm nay, Hôm qua, 7 ngày qua, Tuần này, Tuần trước, Tháng này, Tháng trước, Năm nay, Năm trước, tùy chỉnh |
| Phương thức bán | Tất cả | Có giao hàng / Không giao hàng; Bán nhanh và Bán thường cùng không giao; không chọn = tất cả |
| Cơ sở ngày | Thanh toán đủ điều kiện | Áp dụng báo cáo doanh thu (Thời gian và phần doanh thu của Nhân viên); ngày bán thay thế. Lợi nhuận dùng cơ sở giao dịch tương thích, Giảm giá dùng ngày bán, Trả hàng dùng ngày trả; không ép tất cả mode theo thanh toán |
| Bảng giá | Không kích hoạt | Pending cả dropdown và hành vi. Không gửi filter hoặc giả định bảng giá chung là toàn bộ. |

Tuần thứ Hai–Chủ nhật, timezone Việt Nam (Asia/Ho_Chi_Minh); không tính tương lai. Đề xuất kỹ thuật interval ngày local [đầu ngày, đầu ngày kế tiếp), giới hạn đến snapshot hiện tại; validate thứ tự và ngày hợp lệ; ngưỡng nhóm ngày/tháng/năm Pending. AND giữa nhóm, OR trong cùng nhóm, chỉ điều kiện có ý nghĩa theo mode. Scope quyền luôn giao với kết quả, không cho client bỏ scope. Mốc ngày theo giao dịch cụ thể cần hợp đồng nguồn.

## 4. Thời gian — doanh thu

| Cột | Định nghĩa |
|---|---|
| Thời gian | Ngày/tháng/năm theo kỳ nhóm; sắp xếp mới nhất trước ở bảng |
| Doanh thu | Khoản tiền hàng đủ điều kiện theo BR-REV trong mode thanh toán; giá trị hàng bán hợp lệ sau giảm ở mode ngày bán |
| Giá trị trả | Số âm; mode ngày thanh toán là phần tiền hàng thực hoàn đủ điều kiện; mode ngày bán là giá trị trả hợp lệ theo sự kiện trả |
| Doanh thu thuần | Doanh thu + Giá trị trả có dấu, cùng basis, không cộng chung hai cơ sở |

Dòng tổng toàn tập được phép xem, không chỉ trang. Chart cột có trục 0, giá trị âm/dương/0; hover kỳ và giá trị chính xác. Bảng cho mở nhiều nhóm cùng lúc; chi tiết đề xuất gồm mã giao dịch gốc, ID sự kiện nguồn, ngày, loại, phần giá trị đóng góp; tổng chi tiết khớp nhóm, tránh lặp giá cả hóa đơn mỗi lần thu. Click mã chỉ điều hướng nếu có quyền. Mẫu drill-down thật Pending. Không lấy ngày tạo làm ngày nhận tiền. Mỗi khoản ghi nhận một lần; nợ cũ chỉ phần mới thu; cọc chỉ khi phân bổ hợp lệ, không thu lại; COD thực nhận đủ điều kiện, không tính phí ship thu hộ; hoàn tiền đúng phần hàng, cấn nợ chưa thu không tự giảm thực thu. Giá/giảm giá lịch sử, giao dịch hủy hợp lệ loại khỏi chỉ số hiện hành; as-of/hồi tố Pending. Số liệu có thể âm. Xem BR-REV và BR-REPORT.

Ví dụ từ ảnh (chỉ kiểm chứng phép tính): 13.189.300 + (-2.235.000) = 10.954.300 VND. Kỳ hiển thị 30/11–05/12/2026; 04/12 là -2.235.000. Không suy ra cơ sở ngày KiotViet. Ví dụ giả lập: hóa đơn 1.000.000, thu 300.000 rồi 700.000 khác ngày; mode ngày bán 1 triệu một lần, mode thực thu 300.000 và 700.000 nếu đủ điều kiện; không lặp SL hoặc tổng hóa đơn.

## 5. Lợi nhuận — lợi nhuận gộp

Bốn mối quan tâm từ đây trở đi là đề xuất đã duyệt, chưa có ảnh chi tiết. Không phải báo cáo tài chính, không lợi nhuận ròng, không trừ thuê mặt bằng, lương, điện nước hoặc toàn bộ phiếu chi. Dùng cơ sở giao dịch và giá vốn tương thích, không lấy tiền thu nợ ngày hôm nay trừ toàn bộ giá vốn xuất hôm nay. Mốc giao dịch được ghi nhận và mapping chi phí ở kỳ khác (đặc biệt giao hàng) cần hợp đồng; BR-DEL xuất kho khi Đã lấy hàng, không xuất lần hai khi giao thành công. Không thay đổi mốc kho.

| Cột | Định nghĩa |
|---|---|
| Thời gian | Kỳ của giao dịch đủ điều kiện |
| Doanh thu / Giá trị trả / Doanh thu thuần | Cùng basis giá trị giao dịch, sau giảm giá lịch sử |
| Giá vốn hàng bán | Cost lịch sử của lần xuất hợp lệ, không dùng giá vốn hiện tại |
| Giá vốn hàng trả | Cost được hoàn nhập hợp lệ theo lần xuất gốc, không nhập lại hai lần |
| Giá vốn ròng | Giá vốn bán trừ giá vốn hoàn nhập (giá vốn hoàn nhập biểu diễn dương trong công thức) |
| Lợi nhuận gộp | Doanh thu thuần theo giao dịch trừ giá vốn ròng |
| Tỷ suất | Lợi nhuận gộp / doanh thu thuần × 100%; N/A nếu mẫu số ≤ 0 hoặc dữ liệu thiếu |

Chart so sánh 3 chỉ số: thuần, giá vốn ròng, lợi nhuận gộp. Cho phép âm. Nếu thiếu cost, không gán 0; đánh dấu thiếu tại dòng/nhóm và tổng bị ảnh hưởng; không trình bày phần tính được như tổng hoàn chỉnh. Đề xuất ghi coverage, lý do; quy tắc chính xác cho cost âm/thiếu, hàng hỏng và kỳ hoàn nhập Pending. Tỷ suất toàn tập lấy tỷ số của tổng tương thích, không trung bình tỷ suất dòng. Ví dụ giả lập: thuần 10 triệu, vốn ròng 6,5 triệu → gộp 3,5 triệu, tỷ suất 35%.

## 6. Giảm giá HĐ

Theo ngày bán. Nguồn snapshot từng dòng và giảm giá toàn đơn; chỉ hóa đơn đủ điều kiện, không lấy giá niêm yết hiện hành, không khôi phục chiết khấu thanh toán. Bảng có mã hóa đơn, thời gian, khách hàng, người bán, tổng trước giảm, giảm hàng hóa, giảm hóa đơn, tổng giảm, tổng sau giảm. Tách giảm dòng và giảm toàn đơn; tổng giảm là tổng hai khoản không trùng, giảm lưu theo VND thực tế dù nhập phần trăm. Giá bảng ưu đãi không mặc định là giảm giá. Tỷ lệ = tổng giảm / giá trị trước giảm; N/A khi mẫu số 0. Chart tổng giảm theo thời gian; tổng toàn kỳ, tách khỏi giảm giá phiếu trả. Hợp đồng làm tròn/phân bổ giảm giá và điều kiện hóa đơn đủ hợp lệ còn mở. Ví dụ 5 triệu − 200.000 − 300.000 = 4,5 triệu, giảm 10%.

## 7. Trả hàng

Nguồn Trả hàng khách, không phải Trả hàng nhập NCC. Bảng: mã phiếu trả, mã hóa đơn gốc nếu có, ngày trả, khách, người nhận trả, số lượng theo đơn vị tương thích, giá trị hàng trả, giảm giá phiếu trả, phí trả, cần trả khách, đã trả khách, còn phải hoàn theo sổ nghiệp vụ, trạng thái. Chart giá trị hàng trả theo thời gian (đề xuất độ lớn dương, ghi rõ đơn vị; không lẫn dấu âm của cột giảm doanh thu). Mỗi phiếu và mỗi khoản thực hoàn có định danh; nhiều phiếu hợp lệ trên hóa đơn không nhân đôi toàn bộ số lượng/hóa đơn; không tính phiếu hủy hiện hành. Hàng đổi: hai chứng từ liên quan; không tự suy ra tiền hoàn bằng giá trị trả hoặc trừ giá trị mua mới hai lần. Cấn nợ không phải tiền thực hoàn. RET-002 còn Draft, Trả nhanh/Chuyển hoàn/Hoàn tiền chỉ dùng phạm vi nguồn đủ điều kiện; không kích hoạt chức năng chưa triển khai. Tổng lượng theo SKU và đơn vị tương thích, không gộp đơn vị khác loại. Mapping tồn kho hàng hỏng, phí và nghĩa vụ hoàn tiền chi tiết Pending. Không đưa dữ liệu số liệu tổng thiếu như hoàn chỉnh.

## 8. Nhân viên

Nhóm theo ID người bán gốc, không theo tên, lịch sử gồm inactive. Bảng: mã/tên nhân viên, số hóa đơn duy nhất trong kỳ, doanh thu, giá trị trả, thuần, tổng giảm, giá vốn ròng, lợi nhuận gộp nếu đủ quyền và dữ liệu. Sắp xếp thuần giảm dần; chart thuần theo nhân viên. Thu nợ của người khác không đổi người bán. Người nhận trả và người thu giữ riêng; phiếu trả gắn người bán hóa đơn gốc nếu liên kết hợp lệ. Không tự quy kết phiếu không có gốc cho người nhận trả; nhóm chưa xác định cần hợp đồng. Phạm vi Staff không mặc nhiên xem người khác. Số hóa đơn unique theo kỳ, không cộng các số đếm ngày nếu cùng hóa đơn có nhiều lần thu; định nghĩa tập hóa đơn bán vs có sự kiện ghi nhận cần xác minh. Nếu cột lợi nhuận xuất hiện cùng doanh thu thực thu, phải ghi rõ basis lợi nhuận giao dịch độc lập, không lấy một trừ trực tiếp cột kia. Giảm giá theo ngày bán, không lặp theo payment. Không payroll, thưởng, hoa hồng, chấm công, đánh giá KPI lương.

## 9. Report Viewer, Chart và xuất

Dùng FT-COMMON-005: phân trang, tìm nội dung, phóng to/thu nhỏ, toàn màn hình, làm mới, hướng giấy, PDF, Excel, in. FT-COMMON-006: chart có giá trị chính xác trong tooltip và trục thời gian, dấu âm/dương/0, hiển thị N/A riêng. Cùng engine tính toán theo mode/basis/scope, không tính lại từ dữ liệu thiếu trên frontend. Xuất tất cả là toàn bộ kết quả của mối quan tâm hiện tại, gồm dữ liệu chi tiết hợp lệ, không chỉ trang/mục mở; chỉ trong Report mode. PDF/bản in cùng snapshot; Excel trường số numeric; mẫu file/chi tiết trình bày Pending. Không tải file hoặc in khi không đủ quyền. Kiểm tra quyền lại khi xuất và scope field/row; ghi Audit Log khi xuất dữ liệu nhạy cảm; chống lặp yêu cầu đang xử lý. Không sửa hóa đơn/đơn đặt/tồn/công nợ/Sổ quỹ; hủy in không đổi dữ liệu.

## 10. Trạng thái và bảo mật

| State | UI và hành vi |
|---|---|
| Loading | Đang đọc; khóa thao tác xuất lặp |
| Empty | Không có bản ghi trong kỳ; không phải lỗi; không tự suy ra thiếu dữ liệu bằng 0 |
| Success | Hiển thị tổng, kỳ, basis, chart hoặc bảng nhất quán |
| Partial/unavailable | Cảnh báo thiếu nguồn; N/A hoặc phần đủ điều kiện được ghi nhãn rõ; chưa đủ để nghiệm thu |
| Error | Thử lại; không gắn nhãn mới vào snapshot cũ |
| Forbidden | Không rò rỉ dòng, tổng, tooltip, dữ liệu xuất hoặc deep link |

Admin/Staff theo RBAC canonical. Quyền đọc báo cáo, doanh thu, cost, profit, toàn nhân viên, in, PDF, Excel tách riêng; mã logic đề xuất, ma trận thực thi chưa chốt. Quyền nguồn và quyền trường đều kiểm tra backend. Không dùng việc ẩn cột frontend như biện pháp bảo mật duy nhất.

## 11. Truy vết và điều kiện nghiệm thu

[100 quyết định](../../../07-management/decisions/report-sales-decisions-v1.0.md) · [Ảnh tham chiếu](../../../01-reference-analysis/bao-cao/ban-hang/reference-notes.md) · [Features](../../../03-feature-specs/bao-cao/report-sales-features.md) · [BR](../../../04-business-rules/report-sales-rules.md) · [Flow](../../../05-user-flows/bao-cao/report-sales-flow.md) · [AC/TC](../../../06-testing/bao-cao/report-sales-ac-tc.md) · [Dependency](../../../07-management/integrations/report-sales-integration-register.md).

Tái sử dụng [Viewer](../../../03-feature-specs/common/FT-COMMON-005-report-viewer.md) và [Chart](../../../03-feature-specs/common/FT-COMMON-006-report-chart.md), [BR-REV](../../../04-business-rules/revenue-rules.md). Các đề xuất kỹ thuật trong tài liệu không phải quyết định mới của chủ shop. Các source gate vẫn mở; không coi N/A là pass. 13 ảnh Pending và không cần bổ sung ngay:

| Mã | Ảnh còn thiếu | Trạng thái |
|---|---|---|
| REM-REPORT-010 | Dropdown Bảng giá | Pending |
| REM-REPORT-011 | Dropdown Thời gian | Pending |
| REM-REPORT-012 | Dropdown Phương thức bán hàng | Pending |
| REM-REPORT-013 | Chi tiết mở rộng khi nhấn dấu + theo ngày | Pending |
| REM-REPORT-014 | Biểu đồ Lợi nhuận | Pending |
| REM-REPORT-015 | Báo cáo Lợi nhuận | Pending |
| REM-REPORT-016 | Biểu đồ Giảm giá HĐ | Pending |
| REM-REPORT-017 | Báo cáo Giảm giá HĐ | Pending |
| REM-REPORT-018 | Biểu đồ Trả hàng | Pending |
| REM-REPORT-019 | Báo cáo Trả hàng | Pending |
| REM-REPORT-020 | Biểu đồ Nhân viên | Pending |
| REM-REPORT-021 | Báo cáo Nhân viên | Pending |
| REM-REPORT-022 | Hành vi và file mẫu khi nhấn Xuất tất cả | Pending |
