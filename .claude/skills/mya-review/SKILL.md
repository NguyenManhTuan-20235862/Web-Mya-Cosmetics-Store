---
name: mya-review
description: "Review pull request, nhánh hoặc diff của Mya Store và báo phát hiện bằng tiếng Việt. Dùng khi người dùng nói review PR, xem lại, hoặc CI đã xong."
---

Lượt review **chỉ đọc**. Chỉ sửa khi người dùng đồng ý sau khi xem kết quả.

1. **Xem CI trước.** CI chưa xong thì báo và chờ. CI đỏ vẫn review, đọc log để nêu đúng nguyên nhân: code sai, test cũ chưa cập nhật, hay môi trường.
2. **Nắm phạm vi:** mô tả PR, plan của chặng, bàn giao trong `docs/progress/`, `git diff --stat`. Đối chiếu từng việc trong plan với code thật, không tin riêng lời mô tả.
3. **Đọc theo rủi ro:** migration, rồi tiền và kho, quyền, API, màn hình, tài liệu. Đọc cả nơi gọi, không chỉ phần đổi. Dùng rule và skill của phần tương ứng.
4. **Những lỗi hay gặp ở repo này:**
   - Danh sách tính tiền hoặc nợ cho toàn bảng trước khi phân trang.
   - Hai màn hiện hai số khác nhau cho cùng một khái niệm.
   - Test đạt vì chèn sẵn dữ liệu mà ứng dụng không tạo ra được.
   - Kiểm dữ liệu gửi lên trước khi kiểm quyền; bộ lọc hoặc file xuất lộ trường không được xem.
   - Migration dựng lại hàm từ bản cũ, làm mất phần mới.
   - Bàn giao ghi "đã đạt" nhưng chỉ chạy một phần bộ test.
   - Một câu báo lỗi dùng chung cho nhiều nguyên nhân.
5. **Kiểm chứng nghi ngờ** bằng cách chạy thử trên DB `_test` tạm, đo tốc độ, thử cách sửa. Dọn file tạm; `git status` phải sạch. Không chạy được thì ghi **Chưa kiểm chứng**.
6. **Báo kết quả**, viết cho người không đọc code:
   - Dòng đầu: merge được hay chưa, vì sao.
   - Từng phát hiện: mức độ (Blocker/Major/Minor), `đường-dẫn:dòng`, tác động với cửa hàng, cách sửa.
   - Bảng đối chiếu với plan, phần chưa kiểm chứng.
   - Kết thúc bằng một câu hỏi xin duyệt sửa và push.
7. **Khi được duyệt sửa:** chỉ sửa đúng phát hiện đã nêu, thêm test, chạy `mya-verify`, commit theo mã việc, push lên nhánh của PR. Không merge khi chưa được yêu cầu.
