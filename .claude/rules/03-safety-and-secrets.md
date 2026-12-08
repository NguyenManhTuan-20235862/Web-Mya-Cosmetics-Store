# Dữ liệu thử và bí mật

- Dùng `.env.example` cho tên cấu hình và placeholder. Không đưa file env thật, cookie, token, khóa, dữ liệu khách hay chứng từ thật vào Git, log, ảnh chụp hoặc kết quả review.
- Khi thấy bí mật, báo loại và vị trí đã che giá trị. Thử nghiệm ghi dữ liệu ở môi trường local hoặc database thử riêng có hậu tố `_test`. Xác nhận phạm vi trước khi tác động hệ thống hay dữ liệu thật.
- Khi cần cài thêm, chạy lệnh có mạng hoặc ghi ngoài phạm vi đã cấp, thực hiện theo quyền đã được người dùng cấp và xin phép nếu còn thiếu.
