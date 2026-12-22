# Chặng 150.4 · SEC-03 — Ảnh riêng tư và xuất chống công thức

## Kết quả trên máy local

Không cần sửa logic ứng dụng: kiểm thử bổ sung trực tiếp tại API và RustFS local đã đạt. Chỉ mở rộng ca kiểm thử cho phạm vi an toàn tệp đã bật; không bật production.

| Ca | Kết quả | Bằng chứng |
|---|---|---|
| Không đăng nhập đọc ảnh hoặc gửi yêu cầu trực tiếp tới kho đối tượng | Đạt local | `stage-150-files-security.test.ts`: GET ảnh qua API 401, Staff thiếu quyền 403, Admin tải lại đúng bytes; GET trực tiếp URL biết trước của ảnh/PDF fixture và LIST bucket không có chữ ký đều trả 403. Đọc có chữ ký chạy thật; không suy từ 404 đối tượng không tồn tại. |
| Sai định dạng, nội dung khác MIME, ảnh hỏng, dung lượng >2 MiB | Đạt local | API 415/422/413 tương ứng; PNG có CRC hợp lệ nhưng dữ liệu ảnh hỏng bị Chromium từ chối. PUT logo PNG khai image/jpeg bị từ chối 422. |
| Kích thước ảnh | Đạt local | PNG có IHDR CRC hợp lệ: chiều 8.193 và ảnh 6.000 × 6.000 (36 triệu điểm ảnh) bị chặn 422; không phát sinh metadata ảnh/logo hoặc object. |
| Chống công thức XLSX/CSV | Đạt local | `table-export.test.ts`: xác minh dữ liệu văn bản bắt đầu bằng = + - @, tab và CR bị thêm dấu nháy đơn, kể cả cột được phép số thập phân. XLSX giữ ô inline text, không có công thức; CSV trích/bao dòng đúng, BOM và kiểu số thật vẫn bảo toàn. Ca bổ sung kiểm tiền tố khoảng trắng/BOM. |
| Kiểm đọc JPEG/WebP, nội dung vỡ và giới hạn đồng thời | Đạt local | `image-decode.test.ts`, `product-images.test.ts`: ảnh giải mã thật; chặn ảnh lỗi, kích thước bytes và quá số ảnh. |

Kiểm bucket có một object ảnh được tạo qua API, một object PDF tổng hợp riêng để xác minh loại file khác (không tuyên bố worker PDF mới đã kiểm). Bucket tạo ngẫu nhiên tại RustFS loopback 59000, không lấy `.env` hay thông tin S3 thật. Schema PostgreSQL `_test` mới cùng bucket riêng được dọn sau ca. Không dùng dữ liệu cá nhân/chứng từ thật.

## Tái lập (CI không bỏ qua)

`corepack pnpm exec vitest run tests/integration/stage-150-files-security.test.ts tests/integration/image-decode.test.ts tests/unit/table-export.test.ts tests/unit/product-images.test.ts --no-file-parallelism --hookTimeout 120000 --testTimeout 60000 --reporter=verbose`

Kết quả đã chạy: 4 file, 10/10 ca. CI hiện chạy `test:unit` và `test:integration` trên Compose local, đã cài Chromium cả web và server; test mới không có skip và không phụ thuộc bucket dự án thật. Còn xác minh bucket policy, TLS, endpoint/private network trên staging thật trước go-live. Chưa nghiệm thu chủ shop, chưa push/PR.
