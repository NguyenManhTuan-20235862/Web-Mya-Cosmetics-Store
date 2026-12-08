# Ca kiểm thử Dashboard v1.0

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


## Ca kiểm thử

| Mã | Kịch bản | Kết quả mong đợi |
| --- | --- | --- |
| TC-DASH-001 | Tạo đơn 1 triệu chưa thanh toán | Doanh thu không tăng |
| TC-DASH-002 | Thanh toán 300 nghìn cho đơn 1 triệu | Tăng 300 nghìn |
| TC-DASH-003 | Đơn đã trả 300 nghìn rồi trả thêm 700 nghìn | Tăng thêm 700 nghìn |
| TC-DASH-004 | Một đơn thanh toán nhiều lần trong ngày | Đếm một hóa đơn |
| TC-DASH-005 | Tạo giao hàng COD chưa thu tiền | Chưa ghi nhận doanh thu |
| TC-DASH-006 | Xác nhận thu tiền COD đủ điều kiện | Ghi nhận tiền hàng |
| TC-DASH-007 | Nhận cọc chưa phân bổ | Chưa ghi nhận doanh thu |
| TC-DASH-008 | Hoàn 200 nghìn từ khoản đã ghi nhận 1 triệu | Doanh thu giảm 200 nghìn |
| TC-DASH-009 | Nhận lại sự kiện đã xử lý | Không ghi nhận trùng |
| TC-DASH-010 | Kỳ trước bằng 0 | Hiển thị dấu — |
| TC-DASH-011 | Tồn 10, ngưỡng 5 | An toàn |
| TC-DASH-012 | Tồn 5, ngưỡng 5 | Sắp hết |
| TC-DASH-013 | Tồn 1, ngưỡng 5 | Sắp hết |
| TC-DASH-014 | Tồn 0 | Hết hàng |
| TC-DASH-015 | Tồn -3 | Cảnh báo tồn âm |
| TC-DASH-016 | SKU chưa có ngưỡng riêng | Dùng ngưỡng 5 |
| TC-DASH-017 | SKU ngừng kinh doanh còn 10 | Tồn vẫn được thống kê |
| TC-DASH-018 | SKU ngừng kinh doanh còn 1 | Loại khỏi danh sách cần nhập |
| TC-DASH-019 | Có 20 SKU cần nhập | Dashboard hiển thị 5 |
| TC-DASH-020 | Chọn Xem tất cả | Danh sách đầy đủ theo quyền |
| TC-DASH-021 | Thiếu quyền xem giá vốn | Payload loại giá trị tồn |
| TC-DASH-022 | Đổi Theo ngày sang Theo giờ | Tổng doanh thu giữ nguyên |
| TC-DASH-023 | Đổi Theo giờ sang Theo thứ | Tổng doanh thu giữ nguyên |
| TC-DASH-024 | Đổi bộ lọc liên tục | Kết quả khớp lựa chọn cuối |
| TC-DASH-025 | Có 19 hoạt động | Hiển thị 18 hoạt động gần nhất |
| TC-DASH-026 | Phát sinh hoạt động mới | Danh sách tự cập nhật |
| TC-DASH-027 | Mở giao dịch trái quyền | Từ chối truy cập |
| TC-DASH-028 | Top khách tải lỗi | Khu vực khác vẫn hoạt động |
| TC-DASH-029 | Mở trên Mobile | Không tràn ngang toàn trang |
| TC-DASH-030 | Chạm một thanh biểu đồ | Hiển thị tooltip tương ứng |

## Trường hợp đặc biệt

| Mã | Tình huống | Xử lý |
| --- | --- | --- |
| EC-DASH-001 | Doanh thu kỳ trước bằng 0 | Hiển thị — |
| EC-DASH-002 | Doanh thu thuần âm | Hiển thị giá trị âm |
| EC-DASH-003 | Không phát sinh hóa đơn | Hiển thị 0 hóa đơn |
| EC-DASH-004 | Ít hơn 10 SKU | Hiển thị số lượng thực tế |
| EC-DASH-005 | Hai SKU đồng hạng | Sắp xếp phụ theo mã SKU |
| EC-DASH-006 | SKU ngừng kinh doanh | Giữ lịch sử bán |
| EC-DASH-007 | SKU hết hàng thuộc Top 10 | Vẫn hiển thị |
| EC-DASH-008 | Khách đã vô hiệu hóa | Giữ lịch sử |
| EC-DASH-009 | Tồn kho âm | Cảnh báo và giữ số âm |
| EC-DASH-010 | Thiếu ngưỡng tồn | Dùng 5 |
| EC-DASH-011 | Thiếu giá vốn | Cảnh báo thiếu dữ liệu định giá |
| EC-DASH-012 | Ít hơn 18 hoạt động | Hiển thị số thực tế |
| EC-DASH-013 | Giao dịch đã mất | Báo không tìm thấy |
| EC-DASH-014 | Đổi bộ lọc liên tục | Chỉ áp dụng kết quả mới nhất |
| EC-DASH-015 | Một khu vực lỗi | Cô lập lỗi |
| EC-DASH-016 | Mất kết nối | Giữ dữ liệu gần nhất và cảnh báo |
| EC-DASH-017 | Thiếu quyền giá vốn | Loại dữ liệu giá vốn khỏi phản hồi |
| EC-DASH-018 | Qua 00:00 khi đang mở | Tự cập nhật kỳ |
| EC-DASH-019 | Ngày không có giao dịch | Điểm biểu đồ bằng 0 |
| EC-DASH-020 | Hai tháng khác số ngày | Chờ DEP-DASH-011 |
| EC-DASH-021 | Thanh toán nhiều lần cùng ngày | Đếm hóa đơn một lần |
| EC-DASH-022 | Nhận lại sự kiện thanh toán | Tiền chỉ ghi một lần |
| EC-DASH-023 | Có trả hàng và hoàn tiền | Giảm trừ một lần |
| EC-DASH-024 | Tồn âm rồi nhập thêm | Dùng định giá Inventory |
| EC-DASH-025 | SKU ngừng kinh doanh còn tồn | Tính tồn, loại khỏi cảnh báo nhập |
| EC-DASH-026 | Cọc chưa phân bổ | Chưa ghi nhận doanh thu |
| EC-DASH-027 | COD chưa xác nhận thu tiền | Chưa ghi nhận doanh thu |
| EC-DASH-028 | Phát sinh hoạt động thứ 19 | Giữ 18 hoạt động gần nhất |
| EC-DASH-029 | Hoạt động liên quan dữ liệu trái quyền | Loại dữ liệu trái quyền |
| EC-DASH-030 | Thiếu dữ liệu nguồn | Hiển thị trạng thái thiếu dữ liệu |

## Bổ sung kiểm tra EC-DASH-023
Trường hợp cấn nợ chưa thu 300.000 và thực hoàn tiền hàng đủ điều kiện 100.000: doanh thu giảm đúng 100.000; retry không giảm lần hai. Gate nguồn RET-002/Sổ quỹ chưa chốt, chưa chạy. [TC-SRET-37](don-hang/tra-hang/sales-return-ac-tc.md)
