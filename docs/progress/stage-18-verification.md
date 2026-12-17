# Chặng 18 · Xóa SKU tạo nhầm HH37 · 16/12/2026

**Chủ shop đã nghiệm thu HH37 trên bản local ngày 16/12/2026. Chưa bật production và không xóa dữ liệu thật.**

- Chỉ Admin xem điều kiện và gọi lệnh xóa. Mỗi lần chỉ một SKU; màn hình ghi rõ xóa vĩnh viễn, yêu cầu nhập lại mã chính xác. Nếu không thể xóa, nêu lý do và gợi ý Ngừng kinh doanh. Không có xóa theo nhóm/hàng loạt.
- Khóa SKU, kiểm lại tồn ở tất cả kho, lịch sử kho và mọi dòng phiếu nhập đang có. Kiểm không dựa vào trạng thái phiếu; mô-đun hiện chưa có thao tác hủy phiếu và chưa nối chứng từ bán/kiểm/trả. Khóa ngoại liên quan không nhận diện thì từ chối và hoàn tác cả giao dịch.
- Không thay đổi chứng từ, log kho hay SKU khác. Luồng tạo phiếu nhập lấy khóa tham chiếu theo thứ tự SKU để không chèn chứng từ tham chiếu vào SKU vừa bị xóa. Ghi audit snapshot SKU, dọn liên kết và chỉ xóa Product cha khi không còn SKU. Ảnh được thu hồi quyền đọc và đánh dấu hết hạn để worker dọn sau khi giao dịch thành công.
- OpenAPI, ESLint, TypeScript, Vite build và diff kiểm qua. Vitest unit + PostgreSQL tích hợp **156/156** (chặn tồn/nháp/phiếu hoàn thành/biến động về 0; quyền và Origin; dữ liệu đổi; rollback theo khóa ngoại; hai lượt xóa cùng lúc; audit, dọn ảnh qua worker và chỉ xóa Product rỗng). Playwright UI Hàng hóa/Nhập hàng **41/41**. E2E **1/1** qua UI + PostgreSQL riêng: phiếu nháp khóa nút xóa, kiểm mã không khớp, hủy không ghi, mã đúng xóa riêng SKU đích và giữ SKU đang có chứng từ.
- Không migration mới, không bật lại các dịch vụ thật hoặc container Store.
