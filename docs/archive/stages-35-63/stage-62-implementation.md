# Chặng 62 · Ma trận quyền Staff

- Admin mở **Thiết lập → Quản lý người dùng → Chi tiết Staff → Phân quyền**. Staff mới không có quyền và không tự sửa quyền. Chủ shop không có thao tác phân quyền, khóa hay hạ vai trò.
- Ma trận quản lý Hàng hóa, Nhà cung cấp, Nhập hàng, Trả hàng nhập và Kiểm kho theo quyền đang có trong Store. Không cấp quyền Thiết lập, giá vốn, lợi nhuận hoặc các màn xem thử. Không bật cờ tính năng. Những quyền cũ ngoài ma trận hiện tại được giữ nguyên, không tự thêm vào lựa chọn.
- Phạm vi phiếu của mình là do mình tạo hoặc được giao. Nhập hàng tách xem của người khác và thao tác của người khác; từng thao tác còn cần quyền tương ứng. Trả hàng nhập tiếp tục áp dụng phạm vi phiếu nhập; Kiểm kho không cho Staff sửa phiếu của người khác. Quyền xem hàng ngừng và giá bán tách khỏi quyền xem danh mục.
- API Admin `GET/PUT /api/v1/users/{id}/permissions`; PUT kiểm Origin, quyền hợp lệ và điều kiện phụ thuộc. Thay đổi dùng phiên bản hiện tại để ngăn ghi đè; lưu chênh lệch và sự kiện `staff.permissions_updated` cùng giao dịch. Không đổi dữ liệu Keycloak.
- Store đọc quyền ở mỗi yêu cầu. Giao diện làm mới theo định kỳ khi đang mở, khi quay lại tab hoặc khi nhận lỗi thiếu quyền; dữ liệu cũ không được dùng lại sau khi phạm vi thay đổi.
