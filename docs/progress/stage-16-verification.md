# Chặng 16 · Đổi trạng thái hàng loạt HH39 · 16/12/2026

**Chủ shop đã nghiệm thu HH39 trên bản local ngày 16/12/2026. Không bật production.** Không làm xóa hàng loạt hay in tem. Trạng thái các phần BE-05 và HH38 đã bàn giao ở chặng trước không đổi.

- Chỉ gửi các SKU đã chọn tùy trang hiện tại, tối đa 100 SKU không trùng. API đối chiếu lại trang và bộ lọc trước khi xác nhận, không lấy các hàng vẫn được đánh dấu từ trang khác. Người có quyền xem/sửa hàng mới dùng được; mở bán lại cần quyền xem hàng ngừng. Kiểm Origin.
- Xem trước số SKU sẽ đổi và số sẽ bỏ qua. Phiên xem trước hết hiệu lực khi dữ liệu hoặc phạm vi trang thay đổi. Ghi cùng một giao dịch, chỉ audit những SKU thực sự đổi. Kết quả báo riêng số đã đổi/bỏ qua. Không tác động tồn kho, giá, chứng từ hoặc SKU không được chọn.
- OpenAPI, client, ESLint, TypeScript, Vite build và diff đã kiểm. Playwright Hàng hóa/Nhập hàng **41/41**; E2E **1/1** với UI + API + PostgreSQL thử: kiểm màn nhỏ, hủy trước xác nhận, đổi đúng SKU, bỏ qua hàng đã đúng trạng thái và không đổi SKU ngoài tập chọn.
- Vitest unit + PostgreSQL tích hợp **150/150**. Ca HH39 kiểm quyền, trang sai, SKU trùng, hơn 100 SKU, hai lượt xác nhận cạnh tranh và ép lỗi audit để xác nhận rollback toàn bộ; các SKU đã đúng trạng thái không có audit thừa.
- Không migration mới. Dùng cơ sở dữ liệu riêng; không bật Store local hay Docker dùng chung.
