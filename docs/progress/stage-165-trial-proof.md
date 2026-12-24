# Chặng 165.4 — Bằng chứng bản dùng thử

- Worktree 165.4 từ `3994979` và commit dữ liệu `9530d34`; không thử trên dev, staging thật hay dữ liệu khách.
- `corepack pnpm install --offline --frozen-lockfile` và typecheck server: Đạt; test `trial-seed-reset.test.ts` 1/1 trên PostgreSQL 18.4 riêng, DB _test. Marker READY; từ chối dữ liệu không đánh dấu và lần seed lại; giữ được reset-state.
- Dựng mới Docker API/worker/web đúng lockfile bằng `tests/fixtures/setup-stage164-trial.mjs prepare/build/start`, project ngẫu nhiên riêng cổng 53163. Ba tài khoản Keycloak thực. Đủ 12 trạng thái vận đơn; dữ liệu chứng từ cùng ngày, không sửa giờ SQL.

## Dữ liệu trước thao tác
40 SKU (3 sắp hết, 2 không có số dư trong đó một ngừng bán); 10 KH, 3 NCC, 2 Staff; 3 phiếu nhập, 1 trả nhập, 2 POS, 1 POS return, 2 delivery returns, 1 kiểm kho. Tồn 3.497 = tổng ledger 3.497. Sổ quỹ 620.000đ = cash 520.000 + bank 100.000; công nợ POS còn 70.000đ.

## Luồng kiểm trên bản thật

`node tests/fixtures/run-trial-compose-browser.mjs --stage164` exit 0. CA HTTPS và hostname được Node xác minh; Chromium fixture dùng bypass riêng cho CA cục bộ, không sửa trust hệ thống. Quyền Staff/Staff giao nhận thực, cookie Secure HttpOnly SameSite, CSP/CORS kiểm qua trình duyệt. Không ghi nhận mật khẩu thực; 7 service log, 10 trường bí mật tạo riêng, không khớp literal.

| Việc theo kịch bản | Bằng chứng | Kết quả kỹ thuật |
|---|---|---|
| Bán tại quầy | HTTP qua phiên Admin đã đăng nhập; hàng giảm 1 | Đạt |
| Thêm khách nhanh | Staff bấm nút, nhập form, lưu; xác nhận khách trong giỏ | Đạt |
| Đặt hàng | HTTP qua phiên Staff, trả 201/id | Đạt |
| Giao hàng | HTTP lập/chuyển 4 mốc đến DELIVERED, tồn khớp; mở menu Staff giao nhận | Đạt |
| COD | HTTP đối soát vào bank | Đạt |
| Trả hàng | HTTP nhận lại hàng giao đã đối soát, hoàn tồn | Đạt |
| Hoàn tiền | HTTP hoàn qua nguồn COD thực; quỹ trở lại đúng | Đạt |
| Thu nợ | HTTP phân bổ 10.000 vào HD cụ thể, nợ giảm và quỹ tăng đúng | Đạt |
| Nhập hàng | HTTP lập và hoàn thành 5 đơn vị, tồn tăng 5 | Đạt |
| Kiểm kho | HTTP tạo, preview token, cân bằng, tồn giảm đúng 1 | Đạt |
| Chốt quỹ | HTTP so số dư trước và sau chuỗi giao dịch, đối chiếu ledger | Đạt |
| Báo cáo | HTTP Cuối ngày snapshot trước/sau, doanh thu tăng đúng 100.000 | Đạt |

Sau kiểm: tồn 3.498 = sổ kho 3.498; quỹ 730.000đ (tăng 110.000 từ POS và thu nợ); công nợ POS 160.000đ (tăng 100.000 bán thiếu trừ 10.000 thu); tổng ledger nợ NCC 175.500.000đ; KH 11, bookings 4, kiểm kho 2. Receipt 5 hàng, POS -1, giao -1/hoàn +1, thêm khoản bán thiếu -1, vận đơn chưa đối soát -1 và kiểm kho -1 => tăng ròng 1.
8 ảnh 1440×900 (02,03,04,05,13,19,20,21) chụp trên bản HTTPS thực, trước các thao tác ghi mới. 02 chụp lại với selector đơn vị Hộp vì hàng có hai đơn vị.

**Chưa nghiệm thu khách:** ca tự động chỉ click thực thêm khách và mở màn; còn lại kiểm HTTP qua Chromium, không phải 12 việc bấm từng control. Không deploy; chưa kiểm máy in thật. Owner review và UAT riêng.
