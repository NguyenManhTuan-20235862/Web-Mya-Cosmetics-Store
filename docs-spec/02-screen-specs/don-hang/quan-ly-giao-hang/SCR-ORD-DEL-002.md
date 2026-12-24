# SCR-ORD-DEL-002 — Chi tiết đơn giao và thu chi

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.

**Functional Baseline v1.0 giới hạn · 04/12/2026.** 77 quyết định dùng chung DEL-001/002; ảnh 05. Chưa production-ready.
## 1. Mục đích và điều hướng
Từ Xem chi tiết hoặc click trạng thái donut của DEL-001. Tiêu đề, quay lại, timestamp, KPI, date filter, status tabs, Xuất Excel, bảng và phân trang; bỏ hai selector carrier. Quay lại giữ trạng thái bộ lọc tổng quan; mở trực tiếp thiếu context dùng mặc định 7 ngày và Tất cả (đề xuất kỹ thuật). Không tạo/sửa ở đây; Action Xem vận đơn mở SHIP-001 theo id, kiểm tra quyền; không tự thay đổi trạng thái.
## 2. Danh sách và bộ lọc
Kế thừa 6 khoảng ngày, timezone, tải/lỗi và timestamp từ DEL-001. Tab Tất cả mặc định khi Xem chi tiết; click donut chọn trạng thái tương ứng. Dùng 12 trạng thái chung, Khác chứa trạng thái không đủ chỗ; danh sách tab tùy biến vẫn Pending. Tab count theo phạm vi ngày/ quyền trước khi áp tab (đề xuất kỹ thuật để tránh số đếm tab khác = 0). KPI trên đầu giữ phạm vi ngày trước tab, hàng tổng bảng theo tab hiện tại; cách trình bày nhãn khác scope là đề xuất kỹ thuật cần nghiệm thu. Sort created_at giảm dần, tie-break id giảm dần là đề xuất kỹ thuật. Pagination 20 mặc định, 10/20/50/100; chuyển tab/date về trang 1; tổng và export không phụ thuộc trang.
| Cột | Nguồn và quy tắc |
|---|---|
| Mã vận đơn | internal shipment code duy nhất, click nếu có quyền |
| Ngày tạo | timestamp nguồn, giờ shop |
| Trạng thái giao | nguồn SHIP, không chỉnh tại báo cáo |
| COD dự kiến | nghĩa vụ thu hộ theo BR-DEL, không cộng canceled |
| Phí giao hàng | phí áp dụng hợp lệ, riêng giá hàng |
| COD đã thu / còn thu | chỉ hiển thị khi nguồn thực thu/điều chỉnh đủ, không giả 0 |
| Action | Xem vận đơn, quyền tương ứng |
Loại bỏ tiền bồi hoàn hãng, GTB Pending. Hàng tổng theo toàn bộ tập lọc hiện hành, không cộng số dòng trang. Định dạng VND; không có dữ liệu hoặc lỗi hiển thị riêng. Khi không quyền tài chính chỉ thấy số lượng và cột được phép. Không cho xuất bằng URL để vượt quyền.
## 3. Xuất Excel
Xuất tất cả kết quả lọc theo thời gian và trạng thái hiện tại, không chỉ trang; dùng cùng rule hàng tổng, quyền dữ liệu tài chính; không xuất cột Pending. File ghi khoảng ngày/mốc tạo, dữ liệu theo scope quyền. Template, giới hạn và job async là đề xuất kỹ thuật/Pending; không tuyên bố chạy thật. Nếu lỗi không báo thành công. 
## 4. Hợp đồng trạng thái và tài chính
Màn này chỉ đọc. [BR-DEL](../../../04-business-rules/delivery-rules.md) là nguồn quy tắc D41–77: xuất kho tại Đã lấy hàng, hoàn tồn thực nhận, mapping invoice, thực thu COD riêng giao hàng; chuyển trạng thái tại Vận đơn. Không suy diễn từ bảng số liệu mẫu.
## 5. Truy vết và nghiệm thu
DEL-D01–10,20–40,41,75–77; [DEL-001](SCR-ORD-DEL-001.md) · [Vận đơn](../van-don/SCR-ORD-SHIP-001.md) · [AC/TC](../../../06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Xác nhận COD, ghi nợ hãng và hoàn tiền chỉ Admin. Staff được xử lý trạng thái và nhận chuyển hoàn theo quyền vận đơn riêng; không chi tiền.
