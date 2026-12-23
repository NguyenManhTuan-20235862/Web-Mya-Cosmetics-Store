# 158.6 - Kiểm thử hai hệ thống (TEST-07)

Kịch bản `tests/fixtures/run-origin-system-scenario.mjs` chỉ được chạy từ runner 158.1 `run-origin-two-system.mjs` với trường `disposable:true`, Store API loopback 3098, Origin Laravel HTTP loopback 8088, CSRF frontend origin loopback 5188. Runner cung cấp 6 SKU/variant ánh xạ tổng hợp, quỹ COD, phiên Admin fixture, PostgreSQL riêng mỗi hệ, Keycloak machine riêng, proxy lỗi ở local. Không đọc .env thật, không dùng dữ liệu thật, không dựng API test-only vào runtime, không đặt đơn/thanh toán thật. SQL dùng để **đọc đối chiếu** qua giao dịch READ ONLY của runner, ngoại trừ helper fixture chỉ được phép sửa một giá bản sao Origin ngay trong test để chứng minh không tự repair.

| Kịch bản (HTTP thật) | Bằng chứng bắt buộc |
|---|---|
| Đồng bộ | Origin hydrate giữ ID variant; rename SKU/đổi giá trên Store, sync -> phản ánh mới; ngừng bán -> variant không còn xuất hiện. Không có raw tồn/giá vốn. |
| Hai khách tranh món cuối | Hai session guest CSRF riêng, quote hợp lệ trước checkout song song; đúng một order Origin + booking OPEN Store, request còn lại bị business conflict; tồn vật lý chưa giảm; guest khác không đọc order. |
| Mất phản hồi | Proxy chỉ làm rơi POST /orders sau success thật từ Store; client recover/replay chính key cũ, lần gọi lại cùng order ID; đúng một order/mapping, không ghi stock. |
| Store outage | Quote trước outage, POST checkout/lookup khi proxy trả lỗi phải thất bại 503/504 hoặc không có kết quả; không tạo một order/mapping hoặc giảm stock. |
| Khách hủy | POST cancel cùng principal và expected version, replay cùng key giữ ID/trạng thái; Store booking CANCELLED; không ghi stock. |
| Trạng thái web | PENDING_CONFIRMATION → PREPARING → SHIPPING → DELIVERED → RETURNED từ giao dịch Store thật (booking conversion, pickup, giao, COD đã đối soát, trả hàng bán; tồn giảm 1 và tăng 1). CANCELLED kiểm ở ca trước. |
| Đối soát | Sync/pull cùng watermark; ghi báo cáo MATCHED thực sự, sau đó cố ý lệch giá read-model Origin ở cùng version; báo cáo DRIFT có chi tiết, không sửa giá Origin/Store; legacy write guards trên dịch vụ chạy khi flag bật, inventory_batches/inventory_movements không thay đổi. |

Trạng thái: **kịch bản đã triển khai, chưa chạy full fixture chờ tích hợp 158.1–158.5**. Chỉ đánh dấu đạt sau bằng chứng run, không suy ra từ unit test hoặc từ việc token/catalog đơn thuần chạy được. Không có production/go-live/UAT ở bước này.
