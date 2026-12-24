---
paths:
  - "tests/**/*"
  - "vitest.config.ts"
  - "playwright*.config.ts"
---

# Kiểm thử

- Quy tắc thuần: unit. Transaction, quyền, migration, gửi lặp, tranh chấp: integration trên PostgreSQL thật. Hành vi màn hình: `tests/ui`. Luồng xuyên web và API: e2e.
- Bắt buộc có test cho thay đổi về tiền, công nợ, tồn, quyền. Phần khác thêm test khi có rủi ro cụ thể.
- Dựng dữ liệu bằng chính API hoặc use case. Chỉ chèn thẳng vào bảng khi không có đường nào khác, và phải tự hỏi dữ liệu đó có sinh ra được trong thực tế không. Test đạt nhờ dữ liệu chèn sẵn không chứng minh chức năng chạy được.
- Integration mỗi file một schema riêng trên DB hậu tố `_test`, tự dọn khi xong. Không dùng dữ liệu khách thật.
- Test cũ đỏ sau thay đổi: xác định do code sai hay do yêu cầu đã đổi, ghi lý do, không nới điều kiện cho đạt.
- Chờ theo trạng thái nhìn thấy, không chờ bằng thời gian cố định. Test lúc đạt lúc hỏng phải tìm nguyên nhân, không chỉ chạy lại.
- CI không chấp nhận e2e bị bỏ qua hoặc chập chờn (`tests/fixtures/verify-e2e-coverage.mjs`). Thêm spec e2e thì phải có job chạy nó.
