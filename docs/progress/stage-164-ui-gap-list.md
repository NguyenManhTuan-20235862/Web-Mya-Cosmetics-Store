# Danh sách UI còn thiếu sau đối chiếu chặng 164

Căn cứ 28 dòng “Chờ màn mới” tại [ma trận 152–163](stage-152-sales-acceptance-matrix.md), trên main 854a10d (gồm PR #79 và #81). Đây là backlog/UI kiểm tra lại, **không** yêu cầu sửa giao diện ở chặng 164. Các mục thiếu bằng chứng khác trong ma trận cũ không được coi là đạt.

| Nhóm | Tiêu chí còn thiếu/chưa đủ | Việc cần khi có đợt giao diện được giao |
|---|---|---|
| Phiếu đặt | BOOK-01 | Mặc định ngày đặt Tháng này, 20 dòng mới trước; kiểm đổi kỳ và trang. |
| Phiếu đặt | BOOK-13 | Tìm nâng cao thu gọn giữ cả nháp chưa áp dụng; đủ các trường từ nguồn thật đã chốt (không sinh liên kết hóa đơn/vận đơn giả); AND giữa các trường. |
| Phiếu đặt | BOOK-31/32/44 | Nối editor/tab và luồng chuyển hóa đơn giữ tab nguồn; F3/F4/picker chung, bảng giá theo quyền/nguồn. Không mở dòng phụ cùng SKU (DEC-PND-007) hoặc nghiệp vụ chưa chốt. |
| POS | INV2-05 | Giá bán màu xanh theo D49, chỉ nguồn bảng giá hiện hành; kiểm click thêm dòng chưa ghi tồn. Không mở form tạo hàng nhanh từ POS (Hoãn). |
| POS | INV2-20/23 | Hai chế độ thường/hình 24/12 desktop, tùy chọn tài khoản; cây/lọc nhóm dạng nháp có Xong/Bỏ qua/Xóa và reset trang. Hiện dùng 30 dòng/lọc trực tiếp. |
| POS | INV2-31/34 | Ghi chú toàn hóa đơn theo tab (khác ghi chú dòng đã có), popup tồn readonly nguồn thật giữ giỏ. Dòng phụ cùng SKU Hoãn. |
| Hóa đơn | INV-008/019/021 | Bộ lọc cây trạng thái có cha/con/indeterminate và chính sách áp dụng; liên kết khách/SKU đúng ID và quyền, khối giao/lịch sử collapse readonly, không mở trường Pending. |
| Hóa đơn | Khoản còn phải thu | API/detail đã có số cần thu, nhưng danh sách chưa render cột `receivableVnd`; không suy từ tổng tiền - đã trả khi nguồn chưa đối chiếu. |
| Trả hàng | SRET-08 | Picker loại trả theo loại được hỗ trợ (khác nguồn bán POS/DELIVERY); giữ ẩn ba thao tác Pending, không mở trả nhanh/hoàn tiền độc lập. |
| Vận đơn | SHIP-19/22 | 15 cột source-backed đã có, 6 mặc định hiện hành so yêu cầu 8; cần thống nhất nguồn 8 cột, tab settings vẫn Pending. Không chế cột/nguồn. |
| Vận đơn | SHIP-20 | Kiểm lưu/hủy/khôi phục và cô lập cấu hình tài khoản hợp lệ; mô hình một Admin hiện hành không có hai người đồng thời được phép xem Vận đơn. Không thêm Admin để qua test. |
| Vận đơn | SHIP-24/25 | Link khách/hóa đơn đúng ID/quyền, hiển thị mã/ngày/người tạo bất biến trong chi tiết; số kiện chưa nguồn nghiệp vụ (DEC-PND-006). |
| Sổ quỹ | CASH-001 | Lần đầu mở Tổng quỹ/toàn kỳ hiện nay; cần mặc định Tiền mặt/Tháng này/Đã thanh toán theo AC nguồn (không đổi cách tính ô tổng). |
| Ngoài đợt | 163.3, 163.5 | Nút sao chép chứng từ, sửa người nhận, thêm khách nhanh cùng các mục đã Hoãn theo plan không thực hiện 164. |

Kết quả test UI 164 được bổ sung trong ma trận. Phân biệt yêu cầu đã chạy kiểm thử UI/API và người dùng nghiệm thu; không đánh dấu Đạt chỉ vì PR merge và CI xanh.
