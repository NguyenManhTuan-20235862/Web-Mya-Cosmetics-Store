# Chặng 164.2 — Bảo mật Store

Bằng chứng trên worktree nhánh 164, dữ liệu tổng hợp; **không triển khai**. Các kiểm tra riêng về Origin, sao lưu/khôi phục và CI liên repo nằm ở bàn giao cùng chặng.

| Tiêu chí | Kết luận kiểm tra | Bằng chứng |
|---|---|---|
| CSP và chống nhúng khác nguồn (SEC-06) | Đạt cú pháp; browser chờ chạy | `nginx -t` thật trên image 1.28.0-alpine, `caddy adapt` thật cho cả trial và staging. Cả ba cùng chính sách: script/connect chỉ cùng nguồn, ảnh cùng nguồn/blob/data, inline style cần cho React, frame cùng nguồn/blob để xem PDF, frame-ancestors và X-Frame-Options chỉ cùng nguồn, chặn object và base/form khác nguồn. Không ghi đè CSP riêng của Keycloak. |
| CORS Store | Đạt ở Fastify | `stage-164-http-security.test.ts`: GET và OPTIONS từ nguồn lạ không trả Access-Control-Allow-Origin; lệnh ghi sai Origin 403. Cookie dự kiến HttpOnly/Secure/SameSite=Lax trên HTTPS; browser chờ xác nhận. |
| Private object storage (SEC-06) | Đạt trên RustFS thật | `node tests/fixtures/run-storage-iam.mjs` tạo container image 1.0.6 cùng phiên bản trial/staging. App PUT/GET/DELETE đúng bucket, không được list bucket (kể cả bucket của mình), tạo bucket, đọc/ghi/xóa bucket khác. Khách vô danh không GET/list; object sibling kiểm tra còn nguyên; chạy bootstrap lần hai từ chối. |
| Log API (SEC-06/ORG-04) | Đạt ở Fastify | `corepack pnpm exec vitest run tests/unit/stage-164-http-security.test.ts --maxWorkers=1`: 2/2 test. Một dòng completion mỗi yêu cầu 200/401/403/404/OPTIONS: UUID request ID, method, route template (unmatched dùng nhãn cố định), status, elapsed ms. Không có marker raw path/query/body, cookie, token hoặc Origin lạ. Giữ định danh máy đã xác thực cho tích hợp. Nginx tắt access log chứa URL, Caddy lọc trường request/response headers khỏi runtime errors. |
| Cấu hình triển khai riêng | Đạt cấu trúc | `docker compose config --quiet` với biến giả cho staging cơ sở + overlay `origin-enabled.compose.yaml`. Overlay chỉ dùng khi được duyệt; không bật integration chỉ bằng danh sách module. |
| Secret scan Store (164.2f) | Đã thực hiện, có giới hạn | `python scripts/scan-git-history-secrets.py --details`: 4.202 blob duy nhất từ mọi ref local, 2 blob nhị phân kiểm signature, 0 bỏ qua do cỡ tệp. 221 blob ứng viên, 118 generic credential-assignment và 226 credential-URL, không signature private key, PAT/cloud/provider token hoặc JWT. Nhóm URL có 3 giá trị mang marker fixture/dev/local; 13 giá trị assignment có marker test; 9 giá trị assignment còn lại chỉ xuất hiện trong test recovery, login, pricing và tệp mẫu env trial/staging. Không thấy bằng chứng credential đang hoạt động. GitHub secret scanning trả HTTP 404 vì chưa bật; không thay đổi cài đặt. |

## Dùng kho tệp riêng

Trial/staging dùng **RustFS**, không dùng chung tài khoản admin kho tệp với app. Thêm thông tin admin riêng vào env trial từ mẫu mới, chạy `--profile setup run --rm storage-provision` trước provision realm/seed. Với staging mới, dùng `--profile storage-bootstrap run --rm storage-provision` khi được phép. Script tạo bucket private, IAM user/policy chỉ có Get/Put/DeleteObject đúng bucket, probe bằng thông tin app và từ chối chạy đè bucket/user/policy hiện có. Không chuyển tự động bucket cũ: kiểm IAM và lập kế hoạch chuyển credential riêng trước khi tiếp tục. Dev/CI fixtures giữ nguyên môi trường dùng để kiểm thử và không phải cấu hình phát hành.

## Tái tạo thử nghiệm HTTPS

Trong repo Store: `node tests/fixtures/setup-stage164-trial.mjs prepare`, tiếp theo `build`, `start`; `node tests/fixtures/run-trial-compose-browser.mjs --stage164`; cuối cùng `node tests/fixtures/setup-stage164-trial.mjs cleanup`. Fixture tạo env ngẫu nhiên trong node_modules, project riêng theo guard, DB `mya_164security_test`, hai hostname .localhost và cổng 53163 loopback. Không in secret hoặc tin cậy CA vào hệ thống. Node kiểm HTTPS bằng đúng CA công khai của proxy, Chromium chỉ dùng context mới riêng cho CA nội bộ này. Không chạy trên DB thật. Kết quả browser sẽ bổ sung sau khi chạy.

## Còn lại trước khi phát hành

Chặng 161 xác minh chứng chỉ công khai/đúng DNS, mạng private và quyền kho tệp thực tế của server, versioning, retention, cảnh báo, kiểm tra lỗi proxy và log tập trung. Quét lịch sử ở đây là heuristic theo chữ ký và assignment, không phải xác nhận mọi secret đã sạch hay credential được xoay vòng; không quét vật thể Git không còn ref trên server. Bật secret scanning, xoay vòng credential hoặc sửa lịch sử nếu phát hiện giá trị thật phải do chủ repo quyết định. Không có nghiệm thu production hoặc PM-20 trong bằng chứng này.
