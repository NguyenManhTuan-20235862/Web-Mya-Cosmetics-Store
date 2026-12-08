# User flows — Báo cáo hàng hóa

## F1 — Biểu đồ Bán hàng
Người có quyền → menu Báo cáo/Hàng hóa → mặc định Bán hàng, Tuần này, gộp off → backend kiểm quyền và truy xuất snapshot → hai Top10 riêng → hover chính xác. Đổi filter/group → snapshot mới. Không dữ liệu: Empty; lỗi: Error/Retry; không quyền: Forbidden. N/A khác 0.

## F2 — Nhóm hàng và gộp
Mở popup → tìm/expand/checkbox nhóm cha/con → Áp dụng → OR nhóm, AND bộ lọc khác → không nhân dòng. Bật gộp Product → dùng factor hợp lệ; nếu không tương thích tách. Report mode thêm gộp nhóm; nếu đa nhóm chưa có mapping đại diện thì giữ gate, không nhân số liệu.

## F3 — Báo cáo và xuất
Chuyển Báo cáo → giữ filter tương thích → xem toàn tập và tổng, mặc định dọc → chọn hướng/zoom/page → liên kết mã theo quyền (hành vi thật Pending) → xuất tất cả hoặc in snapshot theo quyền → ghi audit cần thiết. Thao tác chỉ đọc; hủy in không đổi giao dịch.

## F4 — Mối quan tâm chưa có UI
Chọn Lợi nhuận/Giá trị kho/Xuất nhập tồn/Chi tiết (tên đã quan sát) → khi UI hoặc nguồn chưa đủ, không kích hoạt chức năng chưa nghiệm thu. Khi gate đóng, dùng basis tương ứng, cost/ledger canonical, quyền và snapshot riêng; không ghi nguồn. Thiết kế UI chi tiết Pending.
