# Luồng tương tác và trạng thái Dashboard

1. Kiểm tra đăng nhập và quyền, sau đó tải các khu vực được phép.
2. Đổi bộ lọc chỉ cập nhật khu vực tương ứng. Hover hoặc chạm để xem tooltip.
3. Bấm chỉ số tồn kho hoặc mục hoạt động để mở màn hình đích theo quyền.
4. Tự động cập nhật khi nghiệp vụ thay đổi, giữ bố cục và vị trí cuộn.

| State ID | Phản hồi |
|---|---|
| ST-DASH-001 | Skeleton tại từng khu vực khi tải lần đầu |
| ST-DASH-002 | Hiển thị dữ liệu đã tải |
| ST-DASH-003 | Hiển thị empty state hoặc số 0 nếu nguồn xác nhận giá trị bằng 0 |
| ST-DASH-004 | Báo lỗi và cho phép thử lại |
| ST-DASH-005 | Các khu vực khác vẫn hoạt động nếu một khu vực lỗi |
| ST-DASH-006 | Chuyển đăng nhập khi hết phiên. Từ chối nếu thiếu quyền trang. Ẩn dữ liệu trái quyền theo khu vực |
| ST-DASH-007 | Giữ dữ liệu gần nhất trong khi cập nhật |
| ST-DASH-008 | Giữ dữ liệu gần nhất và cảnh báo dữ liệu có thể cũ khi mất kết nối |

Giao dịch đích đã mất hiển thị thông báo không tìm thấy. Đổi bộ lọc liên tiếp chỉ áp dụng kết quả khớp lựa chọn cuối cùng. Tự cập nhật kỳ khi qua 00:00.
