# SCR-REPORT-001 — Báo cáo cuối ngày

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn · MOD-REPORT · 05/12/2026**

**82/82 quyết định xác nhận (76 đề xuất + 6 phương án); 4 ảnh tham chiếu; 9 ảnh bổ sung Pending.** Chỉ chốt chức năng và nguyên tắc; không phải kết quả chạy ứng dụng hay nghiệm thu production. Các hợp đồng nguồn Pending không được tự triển khai bằng số liệu suy đoán.

## 1. Mục tiêu và phạm vi

Chủ shop xem và đối chiếu bán hàng, lượng hàng và thu chi theo ngày/kỳ; staff chỉ xem phạm vi được cấp. Module có Cuối ngày, Bán hàng, Đặt hàng, Hàng hóa, Khách hàng, Nhà cung cấp, Nhân viên. Sáu màn hình sau chưa phân tích; Báo cáo Kênh bán hàng và Tài chính EXCLUDED. Không xóa ledger, dữ liệu giá vốn/công nợ/hạch toán. Không có liên kết điều hướng đến trang tài chính bị loại. Không chỉnh sửa chứng từ từ báo cáo, không thiết kế mẫu tùy ý.

## 2. Bố cục và điểm vào

Menu Báo cáo → Cuối ngày. Tiêu đề Báo cáo cuối ngày, sidebar bên trái có kiểu hiển thị, mối quan tâm, thời gian, đối tượng và phương thức. Viewer bên phải có toolbar, giấy báo cáo, header, bảng dữ liệu và dòng tổng; vùng xem có thể cuộn. Mặc định Bán hàng / ngày hiện tại / dọc / theo ngày thanh toán. Tên shop, tiêu đề, thời gian lập và kỳ báo cáo là bắt buộc. Không hiển thị chi nhánh. Hỗ trợ A4 dọc/ngang; không làm thay đổi dữ liệu. Không sao chép quảng cáo và banner thử nghiệm. Xem [Report Viewer](../../../03-feature-specs/common/FT-COMMON-005-report-viewer.md).

## 3. Điều khiển và bộ lọc

| Điều khiển | Default | Hành vi và dữ liệu |
|---|---|---|
| Kiểu hiển thị | Báo cáo; dọc | Dọc/ngang; không đổi số liệu. |
| Mối quan tâm | Bán hàng | Bán hàng / Hàng hóa / Thu chi. Hai mode sau được duyệt nhưng chưa có ảnh. |
| Cơ sở thời gian (Sales) | Ngày thanh toán | Theo ngày bán hoặc ngày thanh toán; hiển thị rõ trong header. |
| Thời gian | Ngày hiện tại | Ngày tùy chọn hoặc khoảng ngày; lịch Việt Nam. |
| Từ giờ/Đến giờ | Trống = cả ngày | Áp dụng một ngày; kiểm tra giờ và thứ tự; không silently đảo khoảng. |
| Khách hàng | Tất cả được phép | Tìm mã, tên, SĐT; nhận diện theo ID không theo tên trùng. Khách lẻ theo nguồn bán hàng. |
| Nhân viên | Tất cả được phép | Người thực hiện nghiệp vụ; selector chung, lịch sử gồm inactive. |
| Người tạo | Tất cả được phép | Actor tạo chứng từ; độc lập người thực hiện. |
| Thanh toán | Tất cả phương thức trong scope | Tiền mặt, chuyển khoản; phương thức thực nhận không đồng nghĩa COD. |
| Phương thức bán hàng | Tất cả | Có giao hàng / Không giao hàng; Bán nhanh và Bán thường đều không giao. |

AND giữa nhóm, OR trong nhóm chọn nhiều; không chọn nghĩa là không giới hạn trong scope được phép. Không có Kênh bán, Nhóm khách, Chi nhánh, Đối tác. Chỉ áp dụng bộ lọc có dữ liệu tương ứng, không âm thầm lọc sai khi đổi mode. PROPOSED: hiển thị hoặc vô hiệu rõ bộ lọc không áp dụng, reset trang về 1 sau đổi dữ liệu, debounce search nếu cần. Mapping nhân viên/actor trên thanh toán cũ và hàng hóa còn Pending. Dữ liệu thẻ/ví lịch sử không tự chuyển thành chuyển khoản, cách hiển thị cần hợp đồng.

## 4. Mối quan tâm Bán hàng

### 4.1. Hai cơ sở ngày

Theo ngày bán: giá trị hàng bán/trả phát sinh hợp lệ trong kỳ, sau giảm giá lịch sử; giá trị giao dịch không đồng nghĩa tiền đã thu. Phiếu trả được xét theo sự kiện trả hợp lệ, không tự sửa hóa đơn gốc. Theo ngày thanh toán (mặc định): sự kiện doanh thu thực thu đủ điều kiện trong kỳ, kể cả nợ cũ, tiền cọc đủ điều kiện phân bổ và COD đã thực nhận. Ngày nhận tiền và ngày đủ điều kiện ghi nhận có thể khác, nhất là cọc; không gộp hai chỉ số. Giữ thông tin ngày bán và ngày thanh toán/ghi nhận có nghĩa; không giả định chúng cùng ngày. Nếu hiển thị cả hai loại số liệu, chỉ cộng theo grain tương ứng, ghi rõ kỳ và định nghĩa. Không lặp lại giá trị cả hóa đơn hay SL mỗi lần thu.

### 4.2. Cột

| Cột | Hành vi |
|---|---|
| Mã giao dịch | ID/mã hiển thị hóa đơn, trả hàng hoặc tham chiếu nguồn thanh toán; định danh chống trùng phải là ID sự kiện, không phải mã hóa đơn đơn lẻ. |
| Thời gian | Thời gian sự kiện tương ứng cơ sở kỳ; header nói rõ. |
| SL | Số lượng hàng của giao dịch hợp lệ; không lặp theo payment. Dùng dấu âm cho trả khi hợp đồng lượng cho phép; không cộng đơn vị không tương thích. |
| Doanh thu | Doanh thu theo BR-REV; phân biệt với giá trị giao dịch. Nhãn phải rõ cơ sở. |
| Thu khác | Khoản liên kết hợp lệ; không cộng thu hộ vào doanh thu tiền hàng. Hợp đồng chi tiết Pending. |
| Phí trả hàng | Từ chứng từ trả; phân biệt phí giữ lại và số thực hoàn; công thức chi tiết Pending. |
| Thực thu | Khoản tiền thực nhận/hoàn có nguồn; không đánh đồng với doanh thu thuần nếu có thu hộ/khác; ngữ nghĩa chi tiết và phân bổ Pending. |
| Khách hàng / Nhân viên / Phương thức thanh toán | Cột tùy chọn; theo scope và dữ liệu nguồn. |
| VAT | Chỉ đưa vào khi hợp đồng thuế xác định; hiện không bật. |
| Làm tròn | Không hiển thị nếu không có nghiệp vụ. Không đồng nghĩa bỏ quy tắc làm tròn kỹ thuật VND. |
| Tổng cộng | Tính toàn tập hợp lệ được phép xem, không theo trang. |

### 4.3. Quy tắc tiền đã duyệt

- Hóa đơn ghi nợ toàn bộ không tạo thực thu. Khoản trả từng phần ghi đúng phần đủ điều kiện, đúng kỳ và một lần. Thu nợ cũ không cộng lại toàn giá hóa đơn.
- Phiếu đặt không là doanh thu. Tiền cọc vào Sổ quỹ khi thực nhận; BR-REV chỉ ghi khi phân bổ vào hóa đơn đủ điều kiện, không sinh thu mới.
- COD dự kiến và giao thành công không đồng nghĩa tiền về shop; chỉ thực nhận đủ điều kiện mới ghi. Phí ship thu hộ không phải doanh thu hàng hóa.
- Trả hàng ghi giá trị hàng trả và tiền hoàn riêng. Cấn nợ chưa thu không phải thực hoàn; giảm doanh thu thực thu khi phần tiền hàng thực hoàn đủ điều kiện, đúng một lần.
- Hủy hợp lệ loại khỏi chỉ số hiện hành; báo cáo as-of/hồi tố qua kỳ chưa xác định. Dùng snapshot giá/giảm giá của chứng từ, không dùng giá bán hiện tại. Không tự cộng tiền góp vốn/chuyển quỹ/thu khác vào doanh thu hàng.
- BR-REV là nguồn chuẩn, không nhân bản công thức riêng; giao dịch chưa đủ hợp đồng không được coi là 0 hoặc số hoàn chỉnh. Thống kê doanh thu thuần cho phép âm.

### 4.4. Ví dụ minh họa (không phải ảnh thật)

Hóa đơn 1.000.000 đ sau giảm, ngày 01/12 thu 300.000, ngày 02/12 thu 500.000, ngày 03/12 thu 200.000. Theo ngày bán ghi 1.000.000 đúng một lần (01/12); theo kỳ ghi nhận thực thu trong giả định không phí/cọc/thu hộ lần lượt 300.000, 500.000, 200.000; tổng 1.000.000. Không lặp SL trên ba khoản thanh toán. Nếu 02/12 thu 500.000 của hóa đơn cũ khác, cũng phản ánh theo ngày thực thu nếu đủ điều kiện. Ví dụ khác: tiền COD 429.000 gồm hàng 399.000 và ship thu hộ 30.000, khi thực nhận đủ thì quỹ +429.000, doanh thu hàng đủ điều kiện +399.000. Khoản trả thực tế có thể âm theo BR-REV.

## 5. Mối quan tâm Hàng hóa

CONFIRMED về phạm vi; mẫu UI/cột chi tiết PROPOSED, chưa có ảnh. Từ sự kiện bán hoàn tất và trả hợp lệ theo nguồn; theo SKU thực và đơn vị cơ sở/tương thích; không nhân theo thanh toán. Không dùng phiếu đặt làm lượng bán; không tự coi chuyển hoàn là phiếu trả bán trùng. Gợi ý bảng: mã, tên, ĐVT, SL bán, SL trả, SL ròng; các chỉ tiêu tiền nếu bổ sung phải dùng BR-REV và quyền tương ứng. Không cộng sản phẩm khác đơn vị thành một con số chung không rõ nghĩa. Mốc đủ điều kiện lấy từ module nguồn; quy đổi, nhiều đơn vị, hoàn/đổi và scope thuộc tính còn Pending. Không sửa tồn kho.

## 6. Mối quan tâm Thu chi

CONFIRMED về phạm vi; mẫu chưa có ảnh. Đọc trực tiếp voucher hợp lệ Sổ quỹ theo kỳ, không tự sinh phiếu. Gợi ý bảng: mã phiếu, thời gian, loại, người nộp/nhận, quỹ, tiền thu/chi và tổng theo tập lọc. Thu dương, chi âm; phiếu hủy không đóng góp chỉ số hiện hành. Tổng quỹ loại transfer nội bộ khỏi thu/chi bên ngoài theo CASH-D95. Nếu xem từng quỹ, hai vế chuyển vẫn là biến động của quỹ đó. Không lấy tổng thu làm doanh thu; không tự xem tổng dòng lọc là tồn quỹ. Nếu hiển thị chỉ số số dư thì dùng đúng CASH-D16 (quỹ + kỳ, không bị bộ lọc chi tiết tác động) và ghi nhãn. Chưa xác nhận selector quỹ, cột cụ thể, cách hiển thị transfer trong chi tiết; không mở Báo cáo tài chính thay thế.

## 7. Viewer, xuất, in

Cùng FT-COMMON-005: refresh, first/prev/next/last, nhập trang, zoom, search nội dung, fullscreen; PDF, Excel, in. PDF và in cùng snapshot preview; Excel dùng numeric và toàn tập lọc, không chỉ trang hiện tại. Hiển thị cùng kỳ/mode/filter/scope; không lưu hồ sơ báo cáo riêng, audit xuất vẫn tồn tại. Không dựa vào việc frontend ẩn nút để bảo vệ dữ liệu. Quy tắc kích thước file, format trang, retention snapshot, phương thức tái tạo và thông báo lỗi xuất Pending kỹ thuật. Không giả định icon xuất của KiotViet hỗ trợ định dạng nào ngoài những chức năng Mya đã duyệt.

## 8. Trạng thái UI

| Trạng thái | Hành vi |
|---|---|
| Loading | Hiện trạng thái tải; ngăn xuất dữ liệu chưa sẵn sàng. |
| Data | Header, bảng, total và toolbar. |
| Empty | Báo cáo không có dữ liệu; giữ bộ lọc; không phải lỗi. |
| Error | Thông báo và thử lại; không hiển thị số 0 giả. |
| Invalid filter | Giải thích điều kiện không hợp lệ, không gửi yêu cầu vô nghĩa. |
| Forbidden | Chặn xem/trường/xuất theo scope backend. |
| Exporting | Hiện xử lý, không gửi lặp; thất bại cho thử lại. |
| Stale | Có thể refresh; không trộn snapshot cũ/mới; xử lý theo viewer. |

## 9. Phân quyền và NFR

Admin trong quyền nghiệp vụ đã duyệt; Staff deny-by-default, phân quyền xem report, xem doanh thu, xem thực thu/dữ liệu khách, phạm vi nhân viên, in, PDF và Excel. Backend áp dụng cùng scope từ truy vấn đến tổng và export; quyền bán không cấp quyền báo cáo. Audit xuất nhạy cảm (actor, kỳ/filter/scope, thời điểm, loại file — chi tiết schema PROPOSED); tránh lưu PII thừa. Không sửa hóa đơn, payment, công nợ, kho hoặc ledger. Performance/SLA/giới hạn date range chưa chốt; dữ liệu nhiều dùng phân trang/tính tổng đúng thay vì cắt ngầm. Không công bố dữ liệu không đủ quyền thông qua tổng. Mã API/ma trận RBAC chưa chốt.

## 10. Traceability và các tài liệu liên quan

[Ảnh và 9 reminder](../../../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md) · [82 quyết định](../../../07-management/decisions/report-daily-decisions-v1.0.md) · [Feature](../../../03-feature-specs/bao-cao/report-daily-features.md) · [BR](../../../04-business-rules/report-daily-rules.md) · [Flow](../../../05-user-flows/bao-cao/report-daily-flow.md) · [AC/TC](../../../06-testing/bao-cao/report-daily-ac-tc.md) · [Hợp đồng tích hợp và Pending](../../../07-management/integrations/report-daily-integration-register.md).

Không dùng bản này làm căn cứ mở tất cả chức năng production; hợp đồng nguồn, sáu báo cáo còn lại và kiểm thử ứng dụng chưa hoàn thành.
