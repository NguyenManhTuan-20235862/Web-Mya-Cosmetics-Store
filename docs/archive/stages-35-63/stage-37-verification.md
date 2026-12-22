# Chặng 37 · Nhóm hàng, Thương hiệu và Vị trí · 17/12/2026

**Đã kiểm 31/31 tiêu chí SGO036–066 cục bộ.** Không phải nghiệm thu chủ shop, kiểm staging hay phê duyệt phát hành.

- **SGO036–050 · Nhóm hàng:** Bổ sung trang quản lý cây tại Thiết lập Hàng hóa. Có thu/mở, tìm kiếm, số SKU gán trực tiếp, tạo gốc/con, đổi tên và chuyển cha. Form loại chính nhóm và toàn bộ hậu duệ khỏi bộ chọn cha; API chặn vòng lặp, tên trùng cùng cha và xóa nhóm đang dùng/có con. Hộp đổi thứ tự có kéo thả lẫn nút Lên/Xuống, chỉ đổi anh em cùng cha. API và bộ lọc Danh sách hàng hóa đã đối chiếu thứ tự; form hàng hóa dùng cùng danh mục và cache được làm mới sau khi lưu.
- **SGO051–058 · Thương hiệu:** Thêm màn tìm kiếm, tạo, đổi tên và xóa danh mục chưa dùng. Dùng số SKU sử dụng từ API, giữ tối đa một thương hiệu trên mỗi SKU và chặn xóa thương hiệu đang dùng. Đổi tên không thay snapshot chứng từ thử.
- **SGO059–066 · Vị trí:** Thêm màn tìm kiếm, tạo, đổi tên và xóa danh mục chưa dùng. Ca HTTP kiểm cùng SKU có hai vị trí nhưng chỉ một số dư kho; đổi tên kệ không làm chuyển tồn hoặc thay phiếu nhập cũ.
- Ba màn chỉ mở với quyền quản lý thiết lập. Giữ tạo nhanh, màn tổng và luồng Staff hiện có. Không đổi API, migration hay nghiệp vụ tồn.

## Kết quả kiểm thử

- Chromium **15/15**: [quản lý danh mục](../../../tests/ui/catalog-management.spec.ts), Thiết lập Hàng hóa, Đơn vị tính, Thuộc tính và bộ lọc. Ca mới kiểm kéo thả thực trong Chromium, nút Lên/Xuống, danh mục trên màn 390 px và quyền truy cập. Dùng API mô phỏng; lượt đầu có một ca hồi quy tìm kiếm bắt nhầm liên kết quản lý mới, đã giới hạn bộ chọn vào vùng kết quả và kiểm lại đạt.
- Vitest **46/46** trên PostgreSQL 18/ICU thử riêng: [API thiết lập danh mục](../../../tests/integration/catalog-settings-http.test.ts), catalog-master-data.test.ts, product-catalog.test.ts. Kiểm khóa cây, số SKU đếm trực tiếp, thứ tự lọc, từ chối xóa liên kết và dữ liệu trước/sau trên phiếu nhập và tồn. Đã dừng máy chủ DB thử.
- TypeScript web, ESLint tệp liên quan, Vite build cục bộ và git diff --check đạt. Vite cảnh báo kích thước bundle; chưa đo hiệu năng trên staging.
