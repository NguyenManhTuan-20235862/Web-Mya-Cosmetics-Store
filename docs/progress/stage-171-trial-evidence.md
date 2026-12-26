# 171.4 — Bản thử từ README, mẫu hoàn toàn tách biệt

## Dựng lần 1 từ main 685e308 (PR #99 merge)

Worktree sạch từ main 685e30897cfa700b384df1d91df35abcf689dad3, không dùng `setup-stage164-trial.mjs` hay Compose override. Làm từng lệnh trong [README](../../infra/trial/README.md) với project chuẩn `mya-store-trial`; preflight không container/volume dự án, credentials độc lập mẫu nằm ngoài repo/context. Compose config --quiet, build api worker web, up postgres/keycloak/storage/proxy, copy CA public, migrate, storage-provision, chờ master realm HTTP200, provision, seed, up api/worker/web. README bổ sung check readiness (quá trình cold Keycloak đang chạy chưa có master realm). Không đổi file compose, không dùng DB dev, không mở ra ngoài. Chỉ 127.0.0.1:53160 nghe trên host; HTTPS Node strict check với public root CA cho cả hai hostname/issuer HTTP200, authorized true. Playwright dùng context chuyên dụng `ignoreHTTPSErrors:true` và chặn request ra ngoài hai origin loopback của bản mẫu; kiểm chứng chuỗi CA độc lập bằng Node strict ở trên. Chưa thao tác import trust trong profile khách; không chỉnh trust store hệ điều hành hay browser mặc định. Không xác nhận chứng chỉ công khai.

Host Docker Desktop Linux engine sử dụng 12 CPU được cấp, RAM 7,604 GiB (`docker info` 8.165.015.552 bytes), Windows. Build có cache các dependencies/image đã pin; dữ liệu/volume hoàn toàn mới. **Build 112,19 s, từ build đến đủ dịch vụ running 368,36 s** (6 phút 8 giây), 15 ca + 6 PDF trong 227,38 s, exit 0. Thời gian có tải test song song; không phải thời gian tải image/dependency lần đầu trên host mới chưa cache.

## Số đo tài nguyên (lần 1)

| Thành phần | RAM ngay sau dựng (MiB) | RAM mẫu trong luồng (MiB) |
|---|---:|---:|
| API | 176,60 | 118,00 |
| Keycloak | 899,10 | 967,50 |
| PostgreSQL | 62,59 | 125,80 |
| Caddy | 14,47 | 20,26 |
| RustFS | 46,34 | 45,74 |
| Web | 11,55 | 13,04 |
| Worker | 323,90 | 334,80 |
| Tổng snapshot | 1.534,55 | 1.625,14 |

Các số trong bảng là 2 ảnh chụp `docker stats --no-stream`, không phải peak dài hạn. Keycloak có mẫu CPU 361,69% khi login. Dung lượng image theo `docker image inspect .Size` (bytes): API 3.927.459.301, worker 3.927.458.997, web 75.986.945, PostgreSQL 623.154.164, Keycloak 750.177.567, RustFS 487.401.302, Caddy 92.809.007. Cộng thô khoảng 9,88 GB (có layer API/worker chung, nên là mức trên cho riêng image, chưa tính cache). Volume snapshot: db 76,56 MB, identity 3,683 MB, objects 3,535 MB, tls 5,203 kB, public_ca 627 B (~83,8 MB tổng). Không tính dung lượng các project khác trên máy. Cache build Docker tổng host không thể quy riêng chặng này. Đề xuất tối thiểu thực dụng **4 vCPU, 8 GB RAM, 40 GB SSD trống** cho máy thử (có headroom build, Keycloak/Chromium worker, log/cache); nếu chỉ kéo image đã dựng có thể thấp hơn nhưng chưa đo. Chưa kiểm chứng ở cấu hình tối thiểu hoặc trên VPS, tải người dùng đồng thời/số liệu thật phải đo riêng.

## 15 việc cùng một lượt (lần 1)

Lệnh `node tests/fixtures/run-stage169-browser.mjs test-results/stage171-trial-first.json --readme-env <env-file> --stage170-print` chỉ chạy trên project mẫu có marker READY. Mọi ghi nghiệp vụ qua UI thật Chromium, Keycloak, API/worker, PostgreSQL, RustFS. 15/15 Đạt, không ghép lượt.

| # | Kết quả |
|---|---|
| 01 | Đạt: HD000015 |
| 02 | Đạt: Tạo 1 khách, cảnh báo trùng, chọn lại khách, giỏ còn 1 hộp. |
| 03 | Đạt: DH000004 |
| 04 | Đạt: VD000013 |
| 05 | Đạt: VD000013 gộp 120.000, phí 5.000. |
| 06 | Đạt: TH000004 |
| 07 | Đạt: TH000004 |
| 08 | Đạt: Thu 20.000đ từ nợ POS. |
| 09 | Đạt: Nhập 2 hộp × 50.000đ, chưa trả NCC. |
| 10 | Đạt: KK000002 |
| 11 | Đạt: 0 ₫ / 970.000 ₫ / -215.000 ₫ / 755.000 ₫ |
| 12 | Đạt: Sales 1.000.000→1.100.000, goods19 dòng, cash755.000, dashboard net130.000→250.000. |
| 13 | Đạt: Hủy giữ giỏ, đổi giá 100.000→120.000, ghi hóa đơn thật. |
| 14 | Đạt: Trả hàng nhập 1×50k đúng preview, nợ NCC−50k. |
| 15 | Đạt: KK000003 : lọc nhóm, kiểm đúng tồn, không đổi ledger. |

Cuối 15 việc: tồn=ledger 3.497, per-SKU drift0; quỹ 620.000→875.000 (760.000 tiền mặt, 115.000 ngân hàng), nợ POS70.000→50.000, nợ NCC175.250.000→175.300.000; Sales ngày 1.220.000, dashboard net370.000, cash report875.000. Sai lệch đối chiếu tồn/quỹ/nợ so mức dự kiến =0. Sáu PDF READY bytes thật: POS, vận đơn, hóa đơn giao, phiếu trả giao, phiếu đặt, thu khách. Đây là biến động mẫu, không phải số mở sổ.

## 171.1 AC-BOOK-51 — Chuỗi in native cùng chứng từ (ngoài 15 việc)

Dùng đúng DH000004 của ca 03, Admin thao tác Lập hóa đơn và Xác nhận hóa đơn qua UI; mã HD000018, invoice ID 685689fd-954f-4943-a2c8-7553c73386ec. Lúc lưu: 4→5 POS invoice, đúng 1 phiếu thu, 1 movement; quỹ875.000→975.000, tồn3.497→3.496. Đây là biến động của thao tác lưu, không phải in.

Lệnh `node tests/fixtures/run-stage169-browser.mjs test-results/stage171-conversion-print.json --readme-env <env-file> --conversion-print` kiểm phiếu nguồn đã COMPLETED và linked đúng ID; tải từ Mở PDF A4 thật. Mở Chrome riêng profile ignored, quan sát native Print preview một trang với HD000018 và đã thu100.000; Cancel, viewer còn đúng HD000018. Ghi marker quan sát local đúng mã, runner đọc DB và mở lại đúng hóa đơn qua UI, tải PDF mới cùng SHA-256, 26.788 bytes mỗi bản. Tiếp tục mở bản reprint bằng Chrome, Print preview lần hai vẫn nội dung/mã đúng, Cancel; đóng đúng cửa sổ test, không bấm Print/không gửi máy in. Ảnh quan sát UI có trong phiên thao tác, không xuất PNG riêng vào repo. Bằng chứng đọc lỗi 409/503 và retry: `tests/integration/stage-170-print-readonly.test.ts` — “170.4 saved booking, customer receipt, return and shipment print reads never post or mutate business rows, pending, error and repeated ready PDFs”.

SQL read-only sau Cancel lần hai: 1 DH000004 trỏ 1 HD000018, tổng 5 POS invoice/13 phiếu thu chi/61 movements, tồn=ledger 3.496, quỹ975.000, nợ POS gốc100.000 (tổng amount_vnd của receivables, không phải dư nợ còn lại), nợ NCC175.300.000; bằng chính mốc sau lưu hóa đơn. 2 snapshot READY của đúng nguồn (A4/K80), không phát sinh chứng từ khi in. Hai PDF re-download SHA-256 bằng nhau. Script exit0. AC-BOOK-51 đạt kỹ thuật; chưa nghiệm thu máy in thật của khách.

## Reset và giả lập cấu hình tên miền

Sau kiểm native, dùng đúng `TRIAL_MODE=1 ./infra/trial/reset.ps1 -EnvFile <env-file> -ConfirmProject mya-store-trial`. Guard 5 volume có nhãn đúng/DB marker READY, xóa đúng project mẫu; **5,94 s**, hậu kiểm không còn container/volume nhãn project. Không force-delete và không dùng script reset khác.

Kiểm config tên miền giả `thu.example.test`, `dangnhap.example.test`, bind0.0.0.0, port443, email mẫu: `docker compose config --quiet` thành công; định dạng JSON kiểm đúng một published port 443, API APP_ORIGIN/OIDC_ISSUER, Keycloak hostname, TLS email cùng env; không đưa config chứa bí mật ra log. Chỉ phân giải cấu hình, không chạy bind công khai hoặc DNS/ACME. **Chứng chỉ công khai: Chưa kiểm chứng.** [Checklist trước khi đưa cho khách](../../infra/trial/before-customer.md).

## Dựng lần 2 sau reset, trên code chặng 171 đã tích hợp

Từ app commit `cec306f203a674f0db413dd44396c6e826f2ea8a`; các commit sau chỉ test/tài liệu. Dựng lại đúng project với 5 volume mới, khóa/mật khẩu/UUID mẫu mới, không sửa Compose. **Build 103,97 s; build + setup 435,64 s** (7 phút 16 giây, có tải test song song). PostgreSQL pin18.4 xác nhận migrations `119_user_list_column_preferences` và `120_audit_client_ip` đã chạy. CA khác fingerprint lần 1; Node strict HTTP200, authorized true cả hai host.

`--login-only` xác nhận cả 3 tài khoản admin/staff/delivery, băng dữ liệu mẫu; trước=sau login, tồn=ledger3.497, quỹ620.000, POS debt70.000, NCC175.250.000. Chạy **lại trọn 15/15** với `node tests/fixtures/run-stage169-browser.mjs test-results/stage171-trial-final.json --readme-env <env-file> --stage170-print`, 6 PDF thật, exit0, **255,67 s**. So deep equality cấu trúc JSON trước/sau/báo cáo giữa hai lượt (bỏ khác biệt thứ tự key của funds), số liệu **khớp chính xác**, tồn từng SKU drift0, quỹ875.000, nợ POS50.000, NCC175.300.000, Sales ngày1.220.000, Dashboard370.000, sai lệch 0. SQL cuối: 1 marker READY, 31 audit có IP, 236 null (seed/system), không rò IP thật ra log. Không thể xem là nghiệm thu thiết bị hoặc host đích.

Snapshot cuối container RAM MiB: api145,3; Keycloak816,5; PG63,43; proxy18,15; RustFS43,73; web9,777; worker109,1 (tổng 1.205,987 MiB). Volume sau 15 ca: DB76,82 MB, identity3,909 MB, objects4,531 MB, TLS5,191 kB, CA627 B. Không đo peak.

Sau kiểm cuối chạy reset.ps1 guard marker lần hai (26,52 s), kiểm **0 container / 0 volume** của project, xóa env và public CA tạm đã tạo. Docker cảnh báo extension jobs pipe đóng nhưng không còn bất kỳ container/volume được gắn nhãn project; reset exit0. Không để bản dùng thử public/luồng live. Các ảnh PDF/test evidence chỉ trong `test-results` ignored.
