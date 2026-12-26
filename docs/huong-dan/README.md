# Hướng dẫn Mya Cosmetics Store

Dùng đúng tài khoản được cấp. Các ảnh minh họa màn thật của bản thử HTTPS với dữ liệu tổng hợp; không chứa dữ liệu khách thật. Tên menu có thể khác nếu shop chưa bật module/chưa cấp quyền.

Mốc ảnh: UI từ main 854a10d (24/12/2026), Chromium 1440×900 trên Caddy/Keycloak/API/PostgreSQL/kho tệp Docker thử thật. Đã xác minh 14 PNG hợp lệ và đủ liên kết ảnh cho 18 hướng dẫn. Không ghi chứng từ trong lúc chụp. Các ảnh 02, 03, 04, 05, 13 và 19–21 đã chụp mới trên bản 165 với ba tài khoản mẫu.

## Staff

- [Đăng nhập, đăng xuất](01-dang-nhap.md)
- [Bán tại quầy](02-ban-tai-quay.md)
- [Lập phiếu đặt](03-dat-hang.md)
- [Giao hàng theo quyền](04-giao-hang.md)
- [Nhận hàng trả theo quyền](05-tra-hang.md)
- [Kiểm kho](06-kiem-kho.md)

Giao hàng/trả hàng Staff làm theo quyền được cấp, COD và hoàn tiền chỉ Admin; Staff có quyền kiểm kho lập phiếu tạm, không cân bằng ngoài quyền.

## Admin

- [Thêm hàng](07-them-hang.md)
- [Nhập hàng](08-nhap-hang.md)
- [Đối soát COD](09-doi-soat-cod.md)
- [Thu nợ](10-thu-no.md)
- [Đối chiếu quỹ cuối ngày](11-chot-quy.md)
- [Báo cáo](12-bao-cao.md)
- [Cấp/thu hồi quyền Staff](13-cap-quyen.md)

## Xử lý lỗi

- [Hết tồn](14-het-ton.md)
- [Phiếu bị sửa](15-phieu-bi-sua.md)
- [Chưa có bản in](16-chua-co-ban-in.md)
- [Quên mật khẩu](17-quen-mat-khau.md)
- [Web ngừng nhận đơn](18-web-ngung-nhan-don.md)

## Chụp lại ảnh (fixture dùng thử)

Từ checkout Store hiện tại, dependency đã khóa và Chromium đã có. Dùng fixture riêng [setup-stage164-trial.mjs](../../tests/fixtures/setup-stage164-trial.mjs) và [capture-stage164-guides.mjs](../../scripts/capture-stage164-guides.mjs). Đảm bảo cổng 53163 và mạng trial fixture không bị môi trường khác sử dụng; không dừng môi trường thật để chạy.

```powershell
node tests/fixtures/setup-stage164-trial.mjs prepare
node tests/fixtures/setup-stage164-trial.mjs build
node tests/fixtures/setup-stage164-trial.mjs start
node tests/fixtures/run-trial-compose-browser.mjs --stage164
node scripts/capture-stage164-guides.mjs "node_modules/.164security-fixture"
node tests/fixtures/setup-stage164-trial.mjs cleanup
```

Fixture tự sinh bí mật dùng thử riêng. Không chia sẻ file fixture, không dùng `.env` thật, chỉ chạy cleanup khi các bước đã xong và không ai đang dùng fixture. Script ảnh chỉ nhận fixture có project/DB `mya_164security_test` đã kiểm marker, không chấp nhận URL tùy ý. Kiểm phiên thử trước khi chụp, chặn các lệnh ghi nghiệp vụ; chỉ mở màn, tạo nháp giao diện không gửi, read query và lập snapshot báo cáo. Nếu đã có fixture 164 riêng đang chạy, có thể truyền thư mục tuyệt đối đã xác minh. Ảnh lưu ở `docs/huong-dan/anh/`. Muốn chụp lại riêng một vài màn, thêm tham số `--only=07-them-hang,18-web-ngung-nhan-don` (chỉ nhận tên ảnh trong danh mục). Các ảnh lỗi minh họa vị trí xử lý, không giả lập lỗi thực.

## Kịch bản dùng thử chặng 171

- [15 việc dùng thử và ghi góp ý](kich-ban-dung-thu.md)
- [Phiếu góp ý một trang in A4](phieu-gop-y-dung-thu.html) (mở HTML trong trình duyệt và in; không chứa mật khẩu).

## Kịch bản người mới (DOC-04)

Trên bản thử riêng: (1) đăng nhập/đăng xuất; (2) bán tại quầy, đối chiếu mã HD; (3) lập/mở phiếu đặt; (4) bàn giao mã giao/nhận hàng trả đúng quyền cho Admin, nêu khi nào đổi tồn/hoàn tiền; (5) lập phiếu kiểm kho nháp nếu được cấp quyền. Admin hỗ trợ đúng quyền, không dùng chung tài khoản. Mỗi việc ghi người thử, ngày, đầu vào, ảnh/kết quả, Đạt/Chưa đạt và vướng mắc. **Chưa kiểm chứng người mới thao tác cả 5 việc**; test tự động và ảnh không thay nghiệm thu.
