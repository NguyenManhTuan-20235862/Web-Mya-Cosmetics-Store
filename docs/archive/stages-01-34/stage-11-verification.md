# Chặng 11 · Đơn vị quy đổi HH23 / BE-06 · 16/12/2026

**HH23 và BE-06 đã kiểm tra cục bộ và được chủ shop nghiệm thu ngày 16/12/2026. Chưa deploy.**

- Form tạo hàng, tạo biến thể, thêm SKU cùng loại và sửa SKU cho cấu hình đơn vị quy đổi. Đơn vị cơ bản giữ hệ số 1; đơn vị quy đổi có hệ số nguyên ≥ 2, không có tồn hay barcode riêng. Có thể dùng giá gợi ý bằng giá cơ bản nhân hệ số rồi sửa thành giá khác; quyền sửa giá tách với quyền chỉnh đơn vị.
- Cờ Bán trực tiếp áp dụng riêng từng đơn vị, mặc định bật. Danh sách hàng lọc theo cờ của đơn vị cơ bản. Phiếu nhập chọn được đơn vị đang dùng dù đã tắt Bán trực tiếp, không trả giá bán cho người chỉ có quyền nhập.
- Sau khi hoàn thành phiếu, thay đổi hệ số cũ bị từ chối 409; có thể ngừng dùng và thêm đơn vị mới. Phiếu nháp có hệ số đã đổi bị yêu cầu lập lại; phiếu đã chốt giữ thông tin cũ. Số lượng tồn chỉ ghi theo đơn vị cơ bản, hoàn thành lại không cộng lần hai.
- Lint, typecheck, build, sinh client đạt; unit 27/27, integration 117/117, E2E 11/11. UI đạt 83/84 ở lượt đầy đủ; ca còn lại tìm trùng nhãn mới, sau khi chọn đúng combobox thì bộ liên quan đạt 2/2, không đổi mã chạy thật. E2E nhập 2 hộp × 6, xem tồn 12 chai, khóa hệ số và giữ dữ liệu đã chốt của phiếu sau khi ngừng đơn vị.
- Dùng schema DB-04, không có migration mới và không ghi dữ liệu thật. Không mở mới POS, bảng giá, kiểm kho hoặc phiếu trả trong đợt này. Vite cảnh báo gói JavaScript chính vượt nhẹ 500 kB; build vẫn đạt.
