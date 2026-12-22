# Chặng 39 · Đồng bộ, bảo mật và xử lý lỗi · 17/12/2026

**SGO088–105 đạt 18/18; kiểm cục bộ 9/10 ca liên phân hệ.** Tổng Thiết lập Hàng hóa 104/105: SGO082 giữ mở cho phân hệ Nhân viên theo lựa chọn của chủ dự án. Không phải nghiệm thu, staging hay phát hành.

- **SGO088–092:** Form thiết lập, tạo nhanh và bộ chọn SKU dùng API/danh mục hiện có. Sau tạo/sửa/xóa, làm mới truy vấn liên quan. Kiểm Chromium tạo nhanh thương hiệu và thấy ngay trong dropdown Hàng hóa ở cùng phiên. Luồng nhanh vẫn cần quyền tạo/sửa hàng; không cấp thêm quyền.
- **SGO093–099:** Dùng chung chuẩn hóa NFC, khoảng trắng, kiểm tên bắt buộc/tối đa 100, chặn tên trùng theo phạm vi cha ở frontend; backend vẫn là lớp quyết định. Đóng, Bỏ qua hoặc Escape khi form đã sửa hiển thị xác nhận; giữ bản nháp nếu chọn Tiếp tục chỉnh. Gửi lặp cùng lúc chỉ chạy một mutation ở frontend; API giữ kiểm tra trùng trong DB.
- **SGO100–105:** Giữ hộp xác nhận xóa, kiểm tham chiếu tại backend, trạng thái tải/rỗng/lỗi/thành công và audit có người thực hiện, thời gian, trước/sau. Đổi danh mục không gọi nghiệp vụ kho, công nợ hay sổ quỹ; đối chiếu test không đổi số dư, thẻ kho, phiếu nhập, giá, quy đổi hay liên kết SKU.

## Ca liên phân hệ

| Ca | Bằng chứng local |
|---|---|
| X01 | Staff không vào màn Admin; API quản lý từ chối thao tác ngoài quyền. Tạo nhanh theo quyền sản phẩm vẫn hoạt động đúng thiết kế. |
| X02 | Hai lượt tạo tên trùng sau chuẩn hóa: một thành công, một 409; giao diện chặn trùng hoặc hiện lỗi. |
| X03 | Từ chối chuyển nhóm cha xuống con, cây không đổi. |
| X04–X05 | Chặn xóa danh mục đang gắn; đổi nhãn với SKU có hai vị trí và hai đơn vị bán vẫn giữ ID, giá, hệ số, số dư, thẻ kho và phiếu cũ. |
| X06 | Engine kho và bán tiền mặt thử chặn tranh xuất quá tồn; phiếu đặt không giữ/trừ tồn. Chưa kiểm tích hợp giao hàng/Origin thật. |
| X07 | Bỏ thay đổi không gửi ghi; ghi thành công có nhật ký actor, thời gian và trước/sau. |
| X08 | Không có công tắc bật lô/HSD; rà route ứng dụng không có endpoint thiết lập bật lô/HSD. |
| X09 | Thiết lập chỉ đọc; tồn âm thử và giá vốn lịch sử không đổi khi mở danh mục/đổi nhãn, không có lựa chọn giá cố định. |
| X10 | **Một phần:** Hàng hóa đọc thứ tự mới và quan hệ cha/con giữ nguyên. Chờ Kiểm kho có lọc nhóm và Báo cáo dùng dữ liệu thật. |

## Kết quả

- **18/18 Chromium** (API mô phỏng) cho [Thiết lập](../../../tests/ui/goods-settings.spec.ts), [quản lý danh mục](../../../tests/ui/catalog-management.spec.ts), Thuộc tính, Đơn vị tính và bộ lọc.
- **59/59 Vitest (8 bộ)** trên PostgreSQL 18/ICU thử riêng; gồm [API danh mục](../../../tests/integration/catalog-settings-http.test.ts), RBAC, kho và phiếu đặt/POS thử. Đã dừng DB thử.
- TypeScript web, ESLint tệp liên quan, git diff --check và Vite build đều đạt. Vite còn cảnh báo kích thước bundle. Không đổi hợp đồng API, migration, dữ liệu thật hay lịch dự án; không deploy.
