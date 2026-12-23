# 157.3 — Outbox nguồn Store (INT-03)

- Migration 101 chỉ sau 099 (order projection) và 100 (catalog projection/cursor). Triggers ghi tập aggregate bẩn theo transaction ID; deferred trigger lấy tập cuối đã dedup, khóa version row theo kind/UUID, tăng version rồi đọc projection canonical trong cùng transaction. Không khóa toàn bộ thao tác nghiệp vụ. Nếu rollback, dirty/version/outbox cùng rollback. Repeatable Read/Serializable xung đột ghi version row sẽ rollback thay vì phát projection cũ phiên bản mới.
- Các writer: products (create/edit/copy/variant/stop/delete/common price), base unit direct_sale/active/factor, tên category/brand/base unit, stock_balances trong kho web, OPEN booking và booking line, origin mapping, delivery invoice/shipment/return, POS return. Thay đổi seller hoặc note không thay projection nhưng booking version vẫn được bảo toàn. Giá riêng bảng khác, staged ảnh/private key không là nguồn web. Hàng xóa giữ SKU tombstone ngay trong dirty row. Cấu hình kho/ngưỡng/active làm tăng revision và cursor 410 bắt buộc snapshot mới thay vì fanout 10k trong transaction; khi chưa cấu hình kho và integration tắt thì không ghi catalog events. Đơn web luôn scoped client mapping.
- 157.2 gọi origin_flush_dirty() sau mapping/booking state cuối để response có đúng version đã enqueue; deferred flush lần tiếp theo không tạo trùng. Coupon restoration tách riêng trường boolean từ order projection. Không PII, số tồn, giá vốn, private key; API validate strict envelope lần nữa.
- Relay giữ thứ tự/version và sequence chỉ sau commit theo 156.3. GET events scoped client, cursor opaque revision, giữ upper bound khi drain, replay cùng cursor cùng items; 30 ngày retention theo prefix đã published, pending không xóa. Không cursor bắt đầu ở retained prefix; Origin phải lấy snapshot watermark/eventCursor trước đồng bộ lần đầu.
- Mục tiêu poll 15–30s và phản ánh ≤60s sẽ đo trên stack 157/158; chưa chứng nhận production.

## Kiểm chứng local
- 3/3 integration origin-events với canonical 099+100+101 thật, DB riêng đã dọn sạch (7.00s): final coalesce, rollback, OPEN manual demand, deletion tombstone, cạnh tranh cùng aggregate, scope client, opaque replay, retention/cursor revision.
- 6 status/order cancellation-reopen và end-to-end machine route sẽ kiểm sau tích hợp 157.2 và root controller/worker; chưa đánh dấu hoàn tất phần này.
- Không push từ worktree, không sửa Origin.
