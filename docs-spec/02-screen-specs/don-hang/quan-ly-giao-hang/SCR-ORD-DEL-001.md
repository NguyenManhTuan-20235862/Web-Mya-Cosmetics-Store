# SCR-ORD-DEL-001 — Tổng quan Quản lý giao hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.

**Functional Baseline v1.0 giới hạn · 04/12/2026.** User đồng ý 77/77 đề xuất (bao gồm hoãn). 7 ảnh chung DEL-001/002; chưa production-ready. 
## 1. Phạm vi, bố cục
Đơn hàng → Quản lý giao hàng mở trực tiếp Thống kê, không submenu Dòng tiền, Hình thức kết nối, Đối tác giao hàng, không carrier API. Một shop, dùng nguồn SHIP-001. Tiêu đề, thời gian cập nhật gần nhất, bộ lọc thời gian trên cùng; 3 cảnh báo, 3 KPI, donut, bảng tổng và Xem chi tiết. Không sửa vận đơn ở đây.
## 2. Bộ lọc và trạng thái UI
Ngày tạo vận đơn, múi giờ shop Asia/Ho_Chi_Minh. Mặc định 7 ngày gồm hôm nay và 6 ngày trước; hôm nay, hôm qua, tháng này, tháng trước, tùy chọn. Tùy chọn có từ/đến, kiểm tra đủ và from ≤ to; ngày kết thúc bao gồm cả ngày (đề xuất kỹ thuật dùng khoảng nửa mở). Đổi lọc tải lại số liệu, làm mới thủ công; timestamp chỉ cập nhật khi tải thành công. Loading, lỗi/retry, rỗng, không quyền; không nhầm lỗi thành số 0. Cảnh báo toàn bộ tồn đọng không bị giới hạn khoảng ngày; hiển thị nhãn phạm vi rõ. 
## 3. Cảnh báo
| Thẻ | Điều kiện | Drilldown |
|---|---|---|
| Giao thất bại | Có lần giao thất bại chưa xử lý, đếm distinct shipment, có thể chồng nhóm khác | Danh sách Vận đơn áp điều kiện lỗi đang tồn đọng |
| Chờ chuyển hoàn | Trạng thái Chờ chuyển hoàn | Danh sách Vận đơn cùng trạng thái |
| Quá hạn | Chưa kết thúc và hiện tại > mốc giao dự kiến hợp lệ | Danh sách Vận đơn quá hạn |
Không có deadline không quá hạn; không cộng 3 card thành tổng distinct. Tiêu chí “đã xử lý thất bại” chi tiết, thay đổi deadline, quyền truy cập và deep link là phần kỹ thuật chưa nghiệm thu; đề xuất đóng cảnh báo khi retry được thực hiện hoặc kết thúc, không tự chốt thành rule mới.
## 4. KPI và bảng
Tập S: các vận đơn theo ngày tạo và quyền xem, không theo ngày giao, trạng thái tại thời điểm đọc. Mỗi shipment_id tính một lần. Count = số vận đơn; COD dự kiến = tổng nghĩa vụ COD hợp lệ theo nguồn, loại đã hủy; phí = tổng phí giao áp dụng hợp lệ, không phải phí đối tác. Cách xử lý phí hủy/điều chỉnh chi tiết Pending; không gán 0 khi nguồn thiếu. Đề xuất kỹ thuật giữ vận đơn hủy trong count nếu nằm phạm vi, không đóng góp COD; cần nghiệm thu. Bảng mỗi trạng thái một dòng và tổng toàn tập, không phụ thuộc phân trang. 11 trạng thái từ ảnh và Đã hủy từ baseline; có thể hiển thị dòng 0 khi dữ liệu đầy đủ. Cột: Trạng thái, Số lượng, COD dự kiến, Phí giao hàng; COD đã thu/còn cần thu chỉ bật khi có hợp đồng nguồn. Bỏ bồi hoàn hãng; GTB Pending. Không hiện dữ liệu tài chính khi thiếu quyền. 265 đơn đều Chờ xử lý, COD 322.340.000, cước 0 là số tham chiếu, không xác nhận thu tiền.
## 5. Doughnut
Chọn Số lượng (default), COD dự kiến, Phí giao. Giá trị mỗi trạng thái từ cùng nguồn và cùng tập S với bảng. Tỷ lệ = giá trị trạng thái/tổng × 100 nếu tổng > 0; tổng 0 hiển thị vòng trung tính và không tỷ lệ; không chia 0; nguồn chưa đủ không giả 0. Hover trạng thái/giá trị/%; màu chung SHIP; click trạng thái mở DEL-002 và giữ ngày. Nếu metric tài chính không quyền thì ẩn, không lộ tooltip. Xem chi tiết mở toàn bộ; quay về giữ lọc. 
## 6. Điều hướng và quyền
Thẻ cảnh báo mở SHIP-001 theo phạm vi toàn bộ tồn đọng, không thừa hưởng khoảng ngày thống kê. Bảng/biểu đồ mở DEL-002 theo khoảng ngày đang chọn; việc click dòng bảng là đề xuất giao diện, không thêm quyết định. Tách xem lượng/tài chính/export. Không làm thay đổi dữ liệu khi xem, lọc, xuất hay refresh.
## 7. Truy vết
DEL-D01–40,75–77; hợp đồng nghiệp vụ D41–74 dùng chung. [BR-DEL](../../../04-business-rules/delivery-rules.md) · [DEL-002](SCR-ORD-DEL-002.md) · [AC/TC](../../../06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md) · [Ảnh](../../../01-reference-analysis/don-hang/quan-ly-giao-hang/reference-notes.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Tổng quan giao hàng và xuất file vẫn chỉ Admin. Không suy ra quyền xem tổng quan từ quyền vận đơn.
