# Chặng 8 · Form Thông tin hàng hóa · 16/12/2026

**Phần đồng bộ danh mục trong HH20/FE-03 đã kiểm tra; chưa deploy.**

- Form tạo hàng đơn hoặc nhiều biến thể chọn nhóm hàng thật; tên, nhóm và đơn vị cơ bản là bắt buộc trong form. Thương hiệu, nhiều vị trí, trọng lượng g/kg và mã vạch là tùy chọn. Có thể tạo nhanh danh mục trong form; API kiểm quyền tạo/sửa hàng. Nhóm mới có thể chọn cha và được chọn ngay sau khi lưu.
- Sửa một SKU giữ được hàng cũ chưa phân nhóm, nạp lại thông tin đã lưu, hỗ trợ bỏ thương hiệu, vị trí và trọng lượng. Dữ liệu danh mục lưu trong cùng giao dịch; các lệnh này không ghi tồn hoặc chứng từ.
- [Hợp đồng OpenAPI](../../openapi.yaml) và client đã cập nhật. API tạo cũ vẫn chấp nhận không có nhóm tại thời điểm này để không phá caller hiện hữu. Chưa chạy migration hay ghi dữ liệu thật.
- Lint, typecheck và build đạt; unit 25/25, integration {count}/{count}, UI 84/84, E2E 9/9 trên môi trường thử riêng. E2E kiểm tạo nhanh cả ba danh mục, nhập 0,125 kg thành 125 g, sửa/xóa liên kết và giữ tồn/thẻ kho/PDF.
- Để đợt sau: sửa tay NCC, ảnh, đơn vị quy đổi, áp dụng cho SKU cùng nhóm, danh mục trên form sao chép/thêm SKU cùng loại và siết nhóm ở mọi đường tạo phía API.
