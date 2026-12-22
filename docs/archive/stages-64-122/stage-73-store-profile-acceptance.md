# Chặng 73 · Nghiệm thu kỹ thuật Thông tin cửa hàng

**Chủ shop đã nghiệm thu chặng 70–73 ngày 18/12/2026.** [PR #13](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/13) đã merge vào `main` tại `30efd5a`. Chưa deploy.

## Kết quả theo phạm vi

| Phạm vi | Bằng chứng |
| --- | --- |
| DB-12 · phần hồ sơ | PostgreSQL 18 thử. Nâng cấp phiếu đã hoàn thành và đang chờ in từ trước migration 039/040; snapshot cũ không đổi và worker vẫn xuất PDF. 038–040 chỉ cộng thêm; không xóa hoặc làm mới dữ liệu lịch sử. |
| BE-32 / FE-29 / API-03 · phần hồ sơ | Chỉ Admin xem/sửa/tải logo. Session/Origin, giới hạn ảnh, nhật ký trước/sau, no-op, từ chối phiên cũ, giữ nháp và gỡ có xác nhận. Ca upload chạy đua bị chặn sau khi phiên kia đã lưu, không đè ảnh hiện hành. |
| PDF lịch sử | Chốt A, đổi hồ sơ và logo, chốt B và phiếu trả, gỡ logo, tải lại. Kho chỉ dùng đối tượng ảnh được ghim. Giả lập thiếu ảnh A: job chờ thử lại, không sinh PDF với ảnh mới; khi khôi phục đúng ảnh A thì in thành công. Phiếu legacy vẫn dùng nhận diện của mẫu cũ. PDF phiếu trả tách bản Admin và Staff có quyền in. |
| Hồi quy nghiệp vụ | So sánh nguyên hàng phiếu, thẻ kho, số dư/giá vốn, bút toán công nợ, Sổ quỹ có phiếu chi thật trong fixture và hóa đơn POS trước/sau thay/gỡ logo. Không sửa động tác ghi kho hoặc tiền. Không thêm đồng bộ Origin. |
| TEST-10 · phần Thông tin cửa hàng | Chỉ nghiệm thu kỹ thuật trên dữ liệu thử. Xem [Chặng 71](stage-71-store-profile-verification.md) và [Chặng 72](stage-72-store-branding-verification.md) cho bằng chứng UI/E2E và các mô-đun lân cận. Không đóng toàn bộ TEST-10. |

## Kiểm cục bộ

- Sinh lại API client không đổi; lint, typecheck, build và 40 ca unit đạt. Bộ API Thiết lập Hàng hóa gồm 20 ca đạt khi chạy riêng trên Windows; ca 50.001 bản ghi vượt ngưỡng 30 giây ở lượt chạy song song, nên lần kiểm cục bộ riêng dùng ngưỡng 90 giây (không thay cổng CI). Biên bản này tách kết quả cục bộ khỏi các cổng chỉ chạy trên CI.

## Hồi quy sau review PR #13

- Hồ sơ cửa hàng yêu cầu xác nhận khi bấm Quay lại. Tiếp tục chỉnh sửa giữ bản nháp, xác nhận bỏ mới chuyển trang và không gửi lệnh lưu.
- Ảnh đã chọn dùng phiên bản mới sau khi sửa thông tin liên hệ. Khi gặp 409, tải lại hồ sơ để đối chiếu với logo hiện tại, giữ ảnh xem trước và chỉ gửi lại khi chủ shop bấm lưu.
- Khi chờ PDF phiếu trả, lỗi 503 giữ ghi chú đang nhập. Nếu API trả 403, chi tiết bị gỡ và không hiện lại khi lần thử tiếp theo gặp 503.
- Kiểm cục bộ đạt 40/40 unit, 24/24 ca tích hợp liên quan trên PostgreSQL thử, 154/154 UI trên Chromium, lint, kiểm tra kiểu và build web. Ba ca mới nằm trong store-profile.spec.ts, store-logo.spec.ts và purchase-returns.spec.ts.

## Cổng GitHub và phát hành

- [CI trên 3f3728a](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50304099769) đạt lint, kiểm tra kiểu, unit, tích hợp, build và 154 UI. E2E chung đạt 19, bỏ qua 16. Hai ca riêng giá và quyền Staff đều đạt. Kiểm tra thư viện còn một cảnh báo mức thấp.
- GitHub Actions đã kiểm tra sửa hồ sơ, lưu và đọc lại logo trên MinIO, gỡ logo, dựng hai ảnh Docker API và worker, chạy Chromium ngoại tuyến và tạo PDF A4 trong cả hai ảnh.
- Trước phát hành: sao lưu dữ liệu và bucket, chạy migration cộng thêm trước khi đưa writer mới nhận giao dịch; không để writer cũ tiếp tục chốt chứng từ khi đã bật snapshot. Khi phải lùi ứng dụng, không drop schema hay xóa tài sản đã được ghim. Sau phát hành cần kiểm trình in/đối chiếu A4 với chủ shop; không coi kiểm thử cục bộ là UAT.
- K80, nhận diện ở các luồng chưa nối và đồng bộ Origin không nằm trong bàn giao này. Không triển khai production trong Chặng 73.
