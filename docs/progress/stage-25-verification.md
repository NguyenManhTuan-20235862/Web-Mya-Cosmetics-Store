# Chặng 25 · HH29: Tạo SKU trong phiếu kiểm kho nháp · 17/12/2026

**Chủ shop đã nghiệm thu HH29 trên bản local ngày 17/12/2026.** Chưa deploy; chưa cập nhật dữ liệu thật.

## Cách nghiệm thu

1. Trên bản thử đã áp dụng migration 019, vào **Kiểm kho → Tạo phiếu kiểm kho**. Tìm SKU đã có, chọn dòng và nhập số đếm 0 hoặc số nguyên. Phiếu rỗng không thể lưu.
2. Bấm **Tạo hàng hóa**, tạo một SKU có tên, Nhóm hàng và Đơn vị cơ bản. Chọn lưu. SKU mới tự vào phiếu với **Thực tế** trống; dòng đã nhập và ghi chú ban đầu vẫn giữ nguyên. Không có nhánh tạo nhiều biến thể. SKU là bản ghi Hàng hóa độc lập: rời phiếu không xóa SKU đã tạo.
3. Chọn **Lưu tạm**. Store cấp mã KK lần đầu. Vào danh sách rồi mở lại phiếu: 0 vẫn là 0, dòng trống hiện **Chưa kiểm**. Tồn đối chiếu và Thẻ kho không đổi.

## Kiểm chứng và giới hạn

- Hồi quy cuối đạt **159 ca unit/tích hợp, 92 ca giao diện và 1 ca đầu-cuối HH29**.

- PostgreSQL: tra SKU, từ chối quyền thiếu và Origin sai, lọc phiếu theo chủ/người được giao, SKU ngừng và tồn âm đọc đúng, chặn phiếu rỗng/trùng, chặn phiên bản tồn cũ, hai lượt lưu đồng thời chỉ tạo một phiếu/audit. So số dư và biến động kho trước/sau không đổi; SKU có phiếu bị chặn xóa.
- Playwright E2E trên PostgreSQL riêng: kích thước màn hình 420 px; mã SKU bị trùng thì giữ phiếu và form, lưu SKU mới thành công tự thêm dòng trống; giữ 0 và ghi chú, đọc lại sau tải trang, cả hai Thẻ kho đều không thêm dòng.
- Client OpenAPI đã sinh lại; ESLint, kiểm kiểu, build và diff đạt. Đã áp dụng 001–019 trên database thử mới.
- Chưa làm chỉnh sửa hay hủy phiếu đã lưu, cân bằng, nhập Excel, in/xuất phiếu hoặc nghiệm thu staging. Không chạy migration lên dữ liệu thật. Migration 019 không cho quay lui nếu đã có phiếu, để tránh mất dữ liệu. Nếu cần quay lui executable, giữ schema cộng thêm và kiểm khôi phục trước mọi thay đổi thật.
