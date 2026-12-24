---
name: mya-stage
description: "Lập plan cho chặng tiếp theo, merge PR đã xong, dọn nhánh và đóng đợt của dự án Mya Store. Dùng khi người dùng nói viết plan, merge, xóa nhánh, đóng đợt."
---

## Viết plan

1. Kiểm code hiện tại trước khi liệt kê việc; không chép nguyên yêu cầu cũ.
2. Mỗi đợt ít chặng, đủ nhỏ để làm và review được. Viết vừa đủ để hiểu, không ghi ngày, không chia theo agent.
3. Mỗi chặng ghi:
   - Tên nhánh `feature/stage-<số>-<tên>`; một nhánh, một PR vào `main`.
   - Các việc có mã (`164.1`, `164.2`): làm gì, ở đâu, điều kiện xong đo được.
   - Phần không làm, và câu hỏi cần người dùng quyết trước khi bắt đầu.
4. Việc chỉ sửa giao diện chạy riêng, không đưa vào plan chặng hay file lịch.
5. Quyết định nghiệp vụ người dùng đã chốt thì ghi vào ADR trong PR của chặng.

## Merge

1. Chỉ merge khi người dùng yêu cầu, CI xanh đủ job trên đúng commit cuối, PR không có xung đột.
2. Dùng merge commit kèm `--match-head-commit <mã đầy đủ>` lấy từ `git rev-parse`. PR nháp thì chuyển sang sẵn sàng trước.
3. Kiểm nhánh nằm trọn trong `main` rồi xóa ở GitHub và trên máy, gồm worktree của nhánh đó, sau đó `git pull --ff-only`.
4. Worktree còn sửa đổi, hoặc commit chưa có trong `main`, thì báo và để nguyên. Trên Windows xóa worktree có thể lỗi đường dẫn quá dài; kiểm không có liên kết trỏ ra ngoài rồi mới xóa phần còn lại.
5. Theo dõi CI của `main` sau merge.

## Đóng đợt

Theo đúng thứ tự, khi CI `main` xanh:

1. Sửa các lỗi còn tồn của đợt.
2. Cập nhật file lịch theo bằng chứng trong code và test. "Đã làm xong" khác "đã nghiệm thu"; chỉ người dùng nghiệm thu.
3. Xóa plan của đợt vừa xong.
4. Viết plan đợt mới.

File lịch và plan nằm ngoài repo; không commit vào Git.
