# Chặng 178.4 · Xác thực khi xuất dữ liệu

## Hợp đồng và phạm vi

- Thiết lập Admin-only, mặc định tắt; PATCH CAS theo version, audit trước/sau. Bật cần Keycloak đã cấu hình nguồn sự kiện; tắt khi đang bật cần grant **security:export** dùng một lần. Không lưu mật khẩu trong Store; đóng/hủy cửa sổ không tính là sai mật khẩu.
- Mỗi lần xuất khi bật: kiểm quyền API cũ, kiểm giới hạn tài khoản, rồi grant xác thực mới theo method + route template chính xác. Grant đúng không thay đổi quyền, không dùng lại hoặc chuyển route. Không sửa công thức nghiệp vụ, không deploy.
- Cơ chế UI áp ở API client tập trung: chỉ khi nhận 428 REAUTH_REQUIRED trên route xuất mới mở helper; retry đúng body và grant một lần, không tự lặp khi 403/429/428 lần hai. PDF xuất là xuất; in report format=print và các bản in chứng từ không bị ảnh hưởng.
- Mẫu nhập trắng (receipt / stocktake / customers / suppliers) không chứa dữ liệu nguồn nên không phải xuất. Mẫu trả hàng nhập có ID dòng nhập thật là xuất dữ liệu, được bảo vệ.

| Method | Route được bảo vệ |
|---|---|
| POST | /api/v1/bookings/export |
| POST | /api/v1/cashbook/vouchers/export |
| POST | /api/v1/product-catalog/export |
| POST | /api/v1/customers/export |
| POST | /api/v1/delivery/overview/export |
| POST | /api/v1/shipments/export |
| POST | /api/v1/products/:id/stock-ledger/export |
| POST | /api/v1/purchase-returns/export |
| GET | /api/v1/purchase-return-sources/:id/template |
| POST | /api/v1/purchase-receipts/export |
| POST | /api/v1/reports/snapshots/:id/export (CSV/XLSX/PDF, loại trừ print) |
| POST | /api/v1/sales-returns/export |
| POST | /api/v1/invoices/export |
| POST | /api/v1/stocktakes/export |
| POST | /api/v1/stocktakes/:id/export |
| POST | /api/v1/suppliers/export |

## Cấu hình Keycloak 26.8.2

Để bật, cần hai client bí mật **riêng** trong realm của OIDC_ISSUER (không dùng web/staff-management client):

- EXPORT_REAUTH_CLIENT_ID / SECRET: standard flow, PKCE S256, callback Store /auth/callback, tắt direct grants và service accounts. Dùng riêng cho export reauth (không login thường). Giữ chính sách mật khẩu/MFA native hiện có.
- EXPORT_EVENTS_CLIENT_ID / SECRET: chỉ client_credentials, tắt standard/direct grants; service account có realm-management **view-events**, scope mặc định **kc-admin-api**. Không cấp manage-users, manage-events hay realm-admin. Mất nguồn sự kiện hoặc cấu hình không đúng thì export đang bật fail-closed 503, không ảnh hưởng thao tác in.
- Realm lưu event LOGIN/LOGIN_ERROR, eventsEnabled=true, retention tối thiểu 30 ngày hoặc vô hạn. Không tự bật/chỉnh realm thật. Bộ đọc lấy đúng subject + dedicated client, chỉ LOGIN_ERROR error=invalid_user_credentials; LOGIN thành công reset số lần sai ngoài lock. Từng event phải có ID, time; nếu dữ liệu bất thường/truncated >500 thì fail-closed. Không lấy nội dung mật khẩu/không count cancellation, unknown other user/client. Thiết lập cần đồng bộ thời gian hệ thống.
- PostgreSQL lưu con trỏ sự kiện, số lần sai và khóa riêng theo account; transaction/folding đồng thời, ngưỡng năm event gốc khóa 15 phút tính từ thời điểm event thứ năm. Event trong khóa không rút/gia hạn khóa; đúng mật khẩu trong khóa không mở khóa. Audit chỉ thời điểm lock, không ghi token/mật khẩu.

## Bằng chứng đã chạy trên dữ liệu mẫu

- `tests/unit/export-events.test.ts` 3/3 pass: “178.4 fetches least-privilege native Keycloak events; only dedicated wrong credentials and verified success count”; “178.4 five consecutive native failures lock exactly 15 minutes; duplicate events and success during lock do not bypass”; “178.4 explicit export purpose allowlist includes source-based template and excludes blank templates or unrelated reads”.
- `tests/integration/stage-178-export-security.test.ts` 2/2 pass, 32,67s: “178.4 all 16 export routes enforce default-off policy, RBAC before reauth, one-use exact grant, and no print prompt”; “178.4 persistent five invalid native event lock blocks both challenge and export, not print or other account; expiry 15 minutes”. PG loopback test riêng; real controller/DB, native event provider mock chỉ ở hai ca này; grant VERIFIED được seed để tập trung kiểm consume/route, không giả nhận mật khẩu thật. CSV được xuất, print PDF thật khi bật và khi lock; quyền Staff, grant sai route/replay, audit, actor khác và expiry đúng.
- Native realm riêng `mya-178-export-test` Keycloak 26.8.2 loopback: service account chỉ view-events thiếu kc-admin-api trả 401; cấu hình đúng scope thì /events/config và /events 200. Chromium native login gửi 5 mật khẩu mẫu sai, xác nhận **5 event LOGIN_ERROR invalid_user_credentials**, cùng subject/client và 5 ID riêng. Store không nhận password. Ca opt-in `tests/native/stage-178-export-native.test.ts`: “178.4 native Keycloak LOGIN_ERROR events drive PostgreSQL lock and expiry without Store password handling” 1/1 pass (11,59s), đọc chính 5 event thật bằng service account, ghi lock/audit PostgreSQL, 429 tại expiry-1ms, mở đúng expiry. Giờ mô phỏng bằng Date fixture, không chờ 15 phút thực.
- `tests/fixtures/stage-178-export-native.mjs` là script lặp lại 5 thao tác native trên realm test. Cung cấp biến MYA_EXPORT_NATIVE_ISSUER, CLIENT, CLIENT_SECRET, READER, READER_SECRET, SUBJECT, USERNAME, REDIRECT_URI (prefix MYA_EXPORT_NATIVE_); không ghi credentials trong code. Sau đó chạy riêng `vitest run tests/native/stage-178-export-native.test.ts --maxWorkers=1` với TEST_DATABASE_URL loopback *_test. Không chạy test native như CI thông thường.
- Chưa chứng minh sự kiện sai OTP riêng biệt trên luồng MFA của dedicated export client, nếu Keycloak ghi chung invalid_user_credentials thì hiện policy xử lý như credential error; không coi cancellation là sai. Chưa cấu hình production, chưa nghiệm thu, chưa đo độ trễ nhiều người xuất; cần kiểm route/popup trên bản tích hợp và các cổng thật khi owner duyệt.

Không tuyên bố nghiệm thu hoặc production-ready chỉ vì các ca mẫu xanh.

