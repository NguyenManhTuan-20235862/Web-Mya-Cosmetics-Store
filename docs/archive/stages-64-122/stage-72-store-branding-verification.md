# Chặng 72 · Logo cửa hàng và nhận diện chứng từ

## Đã triển khai

- Admin chọn/xem trước/lưu/thay/gỡ logo tại hồ sơ. Hỗ trợ ảnh tĩnh JPG/JPEG, PNG, WebP tối đa 2 MiB. Chỉ route upload được nới giới hạn body; kiểm MIME thực và khả năng giải mã bằng Chromium offline. Thao tác ghi kiểm Origin, phiên bản và audit trước/sau. Lỗi lưu trữ không đổi logo hiện tại.
- Logo qua S3 với khóa bất biến. Thay/gỡ chỉ đổi liên kết hiện hành; giữ tài sản mà chứng từ cũ đang ghim. Upload chưa hoàn tất có bản ghi staging, không có URL công khai và không tự dọn object/chứng từ lịch sử.
- Hai luồng hoàn thành phiếu nhập và luồng hoàn thành phiếu trả hàng nhập chụp tên, điện thoại, địa chỉ đã phân giải và logo trong transaction ghi nhận. PDF worker đọc snapshot và object đã ghim, không tra hồ sơ hiện tại. Logo góc trên trái, giữ tỷ lệ, tối đa 20 mm A4. Phiếu nhập cũ không có snapshot nhận diện giữ header `Mya Cosmetics Store`; phiếu trả cũ chưa có PDF giữ bản in cũ. Không tạo lại tài liệu READY khi đổi logo. Asset lịch sử thiếu/hỏng thì retry, không mượn logo mới.
- Phiếu trả mới có PDF cố định từ worker. Admin có bản đủ giá trị, Staff có quyền xem phiếu và in nhận bản không có giá trị trả. Không thay đổi quyền xem phiếu gốc, tiền, tồn kho hay công nợ.
- Chỉ nối các luồng chứng từ đã nêu. Không tự mở mẫu in bán hàng, trả hàng bán, Sổ quỹ, báo cáo hay luồng giao hàng chưa có điểm tích hợp phù hợp; K80 chưa thuộc hai mẫu A4 này. Không đồng bộ Origin.

## Kiểm cục bộ

- **61 integration** trên PostgreSQL 18 thử; ca mới chạy bộ giải mã ảnh và PDF Chromium, adapter AWS SDK tới máy chủ tương thích S3 trên loopback. Kiểm dung lượng lớn hơn giới hạn API chung, ảnh quá 2 MiB, MIME sai, thiếu quyền, sai Origin, lỗi S3, phiên bản cũ, audit và replay. Kiểm phiếu A chốt với logo A, đổi qua B, chốt phiếu khác rồi gỡ logo; worker vẫn lấy đúng asset và PDF Staff khác bản Admin. Đây không phải kiểm bucket production/MinIO thật.
- **7 UI** kiểm chọn/xem trước, giữ ảnh khi lỗi, gỡ có xác nhận, hồi quy hồ sơ và phiếu trả; kiểm phiếu mới chỉ hiện liên kết PDF sau khi worker sẵn sàng.
- **2 E2E** Chromium → API → PostgreSQL thử: lưu hồ sơ và luồng Nhập/Trả hàng nhập; mở Thiết lập không làm đổi phiếu/thẻ kho.
- Lint, typecheck, build và sinh OpenAPI client đạt. API và worker dùng cùng Chromium runtime trong Docker; chưa chạy build ảnh Docker tại máy này vì Docker Engine không hoạt động.
- Không deploy và không chạy migration trên dữ liệu thật. Nghiệm thu liên phân hệ, ảnh Docker/CI và UAT chủ shop thuộc Chặng 73.

Chạy lại: cài Chromium phù hợp cho server bằng `pnpm --filter @mya/server exec playwright install chromium`; đặt `MYA_BRANDING_TEST=1` và `TEST_DATABASE_URL` trỏ DB thử loopback hậu tố `_test`, chạy `pnpm exec vitest run tests/integration/store-branding.test.ts --testTimeout 30000`. UI: `pnpm test:ui store-logo.spec.ts store-profile.spec.ts purchase-returns.spec.ts`.
