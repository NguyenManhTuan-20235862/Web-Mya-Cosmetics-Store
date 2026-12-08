# FT-COMMON-001 — Bộ lọc thời gian

Dashboard v1.0 xác nhận 5 kỳ. Mặc định Tháng này cho cả doanh thu, Top SKU và Top khách. Các dropdown độc lập. Kiểm kho tái sử dụng 5 kỳ và thêm Tùy chỉnh, lọc theo ngày tạo.


| Mã | Nhãn | Phạm vi |
| --- | --- | --- |
| TODAY | Hôm nay | Ngày hiện tại đến hiện tại |
| YESTERDAY | Hôm qua | Toàn bộ ngày trước |
| LAST_7_DAYS | 7 ngày qua | 7 ngày lịch gồm hôm nay |
| THIS_MONTH | Tháng này | Đầu tháng đến hiện tại |
| LAST_MONTH | Tháng trước | Toàn bộ tháng trước |
| CUSTOM | Tùy chỉnh (Kiểm kho) | Từ ngày đến ngày, hợp lệ, đủ hai ngày |

Múi giờ cửa hàng UTC+7 (`Asia/Ho_Chi_Minh`, baseline đề xuất). Kỳ hiện tại tự cập nhật qua 00:00. Dropdown chọn một, hiển thị dấu tích lựa chọn, đóng khi chọn, cập nhật khu vực tương ứng không tải cả trang; chỉ áp dụng phản hồi khớp lựa chọn mới nhất. Tùy chỉnh loại trừ preset; ngày bắt đầu ≤ ngày kết thúc. So sánh tháng khác số ngày chờ DEP-DASH-011.
