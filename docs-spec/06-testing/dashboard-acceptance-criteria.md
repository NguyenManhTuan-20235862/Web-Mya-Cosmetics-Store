# Nghiệm thu Dashboard v1.0

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Các ca phụ thuộc module nguồn được nghiệm thu khi quy tắc tương ứng đã hoàn thiện. Xem [danh sách phụ thuộc](../07-management/dependency-register.md).

## Tiêu chí nghiệm thu

| Mã | Điều kiện nghiệm thu |
| --- | --- |
| AC-DASH-001 | Hiển thị 4 nhóm kết quả bán hàng hôm nay |
| AC-DASH-002 | Đếm hóa đơn đúng, không trùng trong ngày |
| AC-DASH-003 | Đủ 3 chế độ biểu đồ doanh thu |
| AC-DASH-004 | Mặc định Theo ngày – Tháng này |
| AC-DASH-005 | Dropdown có 5 lựa chọn thời gian |
| AC-DASH-006 | Đổi thời gian cập nhật đúng biểu đồ |
| AC-DASH-007 | Tooltip doanh thu hiển thị giá trị đầy đủ |
| AC-DASH-008 | Top hàng bán chạy tối đa 10 SKU |
| AC-DASH-009 | Hai tiêu chí xếp hạng hàng bán chạy |
| AC-DASH-010 | Tooltip hàng hóa có tên đầy đủ và giá trị |
| AC-DASH-011 | Top khách có bộ lọc thời gian |
| AC-DASH-012 | Tooltip khách hiển thị giá trị mua |
| AC-DASH-013 | Top khách trống hiển thị Empty State |
| AC-DASH-014 | Feed tối đa 18 bản ghi |
| AC-DASH-015 | Thấy 14 hoạt động ở viewport Desktop chuẩn |
| AC-DASH-016 | Cuộn xem hoạt động còn lại |
| AC-DASH-017 | Tên nhân viên và hành động nổi bật |
| AC-DASH-018 | Có khu vực tổng quan tồn kho |
| AC-DASH-019 | Chỉ số tồn kho khớp nguồn |
| AC-DASH-020 | Dữ liệu hiển thị đúng quyền |
| AC-DASH-021 | Lỗi một khu vực không làm hỏng Dashboard |
| AC-DASH-022 | Tồn kho nằm dưới kết quả bán hàng |
| AC-DASH-023 | Đủ 5 chỉ số tồn và danh sách cảnh báo |
| AC-DASH-024 | Mỗi SKU có ngưỡng riêng |
| AC-DASH-025 | Xếp hạng theo từng SKU/phân loại |
| AC-DASH-026 | Bao gồm nhóm Khách lẻ |
| AC-DASH-027 | Tổng doanh thu nhất quán giữa ba chế độ |
| AC-DASH-028 | Ghi nhận doanh thu theo khoản thanh toán |
| AC-DASH-029 | So sánh với toàn bộ ngày hôm qua |
| AC-DASH-030 | Hoạt động tự cập nhật |
| AC-DASH-031 | Điều hướng chi tiết hoạt động đúng quyền |
| AC-DASH-032 | QR ting ting nằm ngoài phạm vi |
| AC-DASH-033 | Hỗ trợ Desktop, Tablet và Mobile |
| AC-DASH-034 | Tooltip hoạt động trên thiết bị cảm ứng |
| AC-DASH-035 | Kho và báo cáo dùng chung nguồn |
| AC-DASH-036 | Thanh toán một phần ghi nhận đúng số tiền |
| AC-DASH-037 | COD chưa thu tiền chưa ghi nhận doanh thu |
| AC-DASH-038 | Cọc chưa phân bổ chưa ghi nhận doanh thu |
| AC-DASH-039 | Thu công nợ không ghi nhận trùng |
| AC-DASH-040 | Trả hàng và hoàn tiền chỉ giảm trừ một lần |
| AC-DASH-041 | So sánh từ đầu tháng với cùng kỳ tháng trước |
| AC-DASH-042 | Loại phí vận chuyển thu hộ khỏi doanh thu thuần |
| AC-DASH-043 | Phân bổ doanh thu từng SKU nhất quán |
| AC-DASH-044 | Top số lượng dùng lượng bán thuần |
| AC-DASH-045 | Ngưỡng cảnh báo mặc định bằng 5 |
| AC-DASH-046 | Tồn âm được hiển thị và cảnh báo |
| AC-DASH-047 | Giá trị tồn dùng giá vốn Inventory |
| AC-DASH-048 | SKU ngừng kinh doanh còn tồn vẫn được thống kê |
| AC-DASH-049 | SKU ngừng kinh doanh được loại khỏi cảnh báo nhập |
| AC-DASH-050 | Danh sách cần nhập thêm tối đa 5 SKU |
| AC-DASH-051 | Có chức năng Xem tất cả |
| AC-DASH-052 | Điều hướng kho áp dụng bộ lọc tương ứng |
| AC-DASH-053 | Tên nhân viên mở thông tin nhân viên |
| AC-DASH-054 | Giữ định dạng thời gian tương đối đã quan sát |
| AC-DASH-055 | Phân quyền riêng từng nhóm dữ liệu |
| AC-DASH-056 | Thống kê tự động cập nhật |
| AC-DASH-057 | Bộ lọc các biểu đồ độc lập |
| AC-DASH-058 | Dữ liệu lỗi có trạng thái riêng với giá trị 0 |

## Làm rõ AC-DASH-040 theo SRET-D66–67
Given hóa đơn 1.000.000, thu 700.000, nợ 300.000, giá trị trả 400.000 (không phí/COD); when cấn nợ 300.000, thực hoàn 100.000 tiền hàng đủ điều kiện; then doanh thu tiền thực thu chỉ giảm 100.000 đúng một lần, không trừ 300.000 nợ chưa thu. Nghiệm thu nguồn chờ RET-002. [AC-SRET-37](don-hang/tra-hang/sales-return-ac-tc.md)
