# Chặng 12 · Chỉnh sửa thông tin chung HH25 · 16/12/2026

**HH25 đã được chủ shop nghiệm thu trên bản local ngày 16/12/2026. Không bật production và chưa deploy.**

- Mặc định giữ form chỉnh riêng SKU. Thao tác **Sửa thông tin chung** chỉ cho người có quyền xem và sửa hàng; hiện trước các SKU đang kinh doanh trong Product cùng loại và chỉ ghi khi xác nhận. SKU dừng bán và Product khác không được áp dụng.
- Chỉ sửa tên cơ sở, nhóm hàng, thương hiệu, mô tả, ghi chú đặt hàng và ghi chú hóa đơn. Đổi tên giữ phần khác biệt giữa biến thể. Không thay SKU, mã vạch, giá, tồn, đơn vị, vị trí, ảnh hoặc ngưỡng kho của SKU khác.
- Kiểm dấu vết dữ liệu đã xem trước; nếu có thay đổi giữa hai lần thao tác, trả 409 và yêu cầu tải lại. Giao dịch ghi các SKU và audit cùng lúc; lỗi không để lại dòng sửa dở.
- Lint, typecheck, build và sinh lại client đạt; unit 27/27, integration 118/118, UI 85/85. Ca E2E HH25 đạt 1/1 qua API và PostgreSQL thử riêng, xác nhận hai SKU giữ giá/mã vạch khác nhau và nhận ghi chú chung. Không đổi schema, không ghi dữ liệu thật.
- Nghiệm thu bản thử không đồng nghĩa với duyệt phạm vi phát hành. Cần quyết định riêng trước khi bật ở production. Tắt tính năng trên production cả UI và API.
