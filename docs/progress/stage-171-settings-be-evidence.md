# Chặng 171.6 — BE-30, BE-39/FE-36

Phạm vi: Store, dữ liệu giả, không thay đổi nghiệp vụ tiền/kho/nợ/giá vốn, không cấp quyền mới, không deploy. Hai migration mới 119 và 120; không sửa migration đã merge.

## BE-30 — Quản lý người dùng (SCR-SETTINGS-USER-001, câu 12–14)

- **Câu 12, một phần:** 11 cột có thể chọn và sắp thứ tự; mặc định 5 cột cũ. Email, Sinh nhật, Địa chỉ, Ghi chú lấy trực tiếp từ hồ sơ nhân viên liên kết. Khu vực, Phường/Xã chọn được nhưng hiện “Chưa ghi nhận” vì hồ sơ nhân viên hiện chỉ có địa chỉ dạng chữ; không suy diễn địa phương, không tự thêm nghiệp vụ sửa địa chỉ. Cần quyết định nguồn dữ liệu có cấu trúc nếu sau này cần hiển thị hai giá trị thực.
- **Câu 13, đạt:** GET/PUT `/api/v1/user-list-columns`, chỉ Admin đang đăng nhập, không nhận user ID từ client, lưu theo khóa tài khoản; phiên thứ hai của cùng chủ shop đọc đúng cấu hình; dữ liệu riêng của tài khoản khác không đổi. Store giữ bất biến một Admin duy nhất. `null` khôi phục mặc định.
- **Câu 14, đạt:** API từ chối 0 cột, khóa không hợp lệ và trùng; DB có constraint cardinality 1–11. UI không thể lưu danh sách rỗng, cột đầu còn mở được chi tiết nếu ẩn tên, nhãn Tôi còn hiển thị. Cột địa phương thiếu nguồn không làm mất quyền hay thông tin thật.

Bằng chứng PostgreSQL thật/Nest/Fastify: `tests/integration/user-directory.test.ts` (7/7):
- “171.6 BE-30: persists owner columns by account; rejects zero, duplicates, invalid keys and Staff writes”
- “171.6 BE-30: additional columns use linked employee profile and never invent region or ward”
- 5 ca hồi quy danh sách/chi tiết, khóa quyền, tìm kiếm và phân trang.

Chromium API fixture: `tests/ui/stage-171-user-columns.spec.ts` 3/3 (390/768/1440 px; tên test “171.6 BE-30: choose and persist account columns, prevent empty and preserve detail access at {width}”); `staff-permission-matrix.spec.ts` 5/5; `user-lifecycle.spec.ts` 4/4.

## BE-39/FE-36 — Lịch sử thao tác (SCR-SETTINGS-AUDIT-001, câu 90)

**Đạt trong API mẫu:** migration 120 bổ sung nullable `inet` lưu IP host (IPv4/IPv6), không cập nhật dòng lịch sử. Fastify resolve IP từ socket hoặc allowlist proxy tin cậy hiện có; không đọc tay X-Forwarded-For. Nếu địa chỉ proxy báo không hợp lệ thì lấy socket peer thật; không có nguồn thì null. Request context tách biệt, plugin chỉ thêm trường IP vào typed audit INSERT trong đúng transaction gốc, bao gồm batch; không ghi thêm bản ghi, không thay trigger append-only/scrub. Dòng worker hoặc hệ thống không đi qua HTTP giữ null. API lịch sử chỉ Admin; cột IP mặc định ẩn, dòng null hiện “Chưa ghi nhận”. Không đưa IP vào log HTTP; không thu thập sự kiện chỉ ở IdP mà Store không nhận. Chưa kiểm chứng proxy của máy chủ khách/production.

PostgreSQL thật/Nest/Fastify: `tests/integration/audit-history.test.ts` 7/7, gồm:
- “171.6 BE-39/FE-36: records only socket or trusted proxy client IP, isolates concurrent requests and leaves historical/system rows unknown”: peer không tin cậy bỏ qua header giả, proxy tin cậy lấy hop gần nhất không tin cậy, IPv6, header lỗi fallback peer, concurrent IP không lẫn, callback lỗi không lộ code, Staff bị 403; bản ghi cũ null và update bị chặn.
- “171.6 BE-39: migration preserves historical row content and refuses destroying recorded IP”: dựng schema thật ở migration 119, tạo dòng audit, chạy đến 120 và đối chiếu toàn bộ cột cũ; down/up khi chưa có IP giữ dữ liệu; rollback khi đã có IP bị từ chối.
- “171.6 BE-39: batch audit writes retain request IP on every committed row and failed replay creates no rows”: hai SKU đổi trạng thái trong một request, hai audit đúng IP peer; gửi lại version cũ 409 và không thêm audit hoặc thay IP.
- 4 ca hồi quy redaction, append-only, ủy quyền, cột cá nhân, lỗi đăng nhập, ghi đúng thao tác.

Chromium API fixture `tests/ui/audit-history.spec.ts` 2/2: “Admin audit navigates live list, opens one detail, filters and preserves column preference” kiểm IP thật 198.51.100.17 và dòng null hiển thị “Chưa ghi nhận”; “Staff cannot navigate the audit screen”.

## Kiểm tra cục bộ

- 20/20 integration (user-directory 7, audit-history 5 trước hai ca mở rộng, stage-145-security 8). Sau thêm hai ca audit, chạy riêng audit-history **7/7**, tổng 22 ca integration khác nhau.
- 14/14 Chromium (12 user + 2 audit), không skip.
- Typecheck ba workspace, lint các file sửa, OpenAPI/client được sinh lại, diff check đạt.
- PostgreSQL cô lập phiên bản 17.12 trong các ca trên; chặng tích hợp chạy toàn bộ suite và trial bằng pin của repo (18.4) trước bàn giao chung. Không dùng DB khách.
- Lần đầu suite song song với các tác vụ khác bị timeout hook cũ 30s và mặc định Vitest 5s; chạy serial bằng testTimeout 30000 như script integration, hookTimeout 90000, không nới timeout trong code. Vòng sau phát hiện test giả định hai Admin không hợp quy tắc, sửa fixture đúng mô hình một Admin cùng hai phiên và kiểm hàng preference lịch sử tài khoản khác. Kết quả trên là vòng cuối, không bỏ ca lỗi.
