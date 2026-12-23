# Chặng 153.1 — Người bán trên chứng từ

DEC-153-001, DEC-PND-006. Migration 096 dùng seller_employee_id (nhân sự nội bộ, kể cả chưa có tài khoản) hoặc seller_user_id (người lập có tài khoản chưa liên kết hồ sơ), seller_id sinh từ đúng một FK và seller_name snapshot. Chứng từ tồn tại trước migration không điền đoán. Mặc định người lập dùng hồ sơ nhân viên đang hoạt động nếu có; người lập không có hồ sơ dùng tài khoản đang hoạt động. Người tạo/ quyền xem chứng từ theo người tạo giữ nguyên. Người bán khác chọn từ danh mục nhân sự hoạt động. Lọc theo ID độc lập, danh sách bao gồm inactive và nhận diện mã nhân viên.

Admin sửa người bán bằng endpoint riêng có kiểm Origin/giá trị cũ/audit lý do; Staff không sửa sau lập. Phiếu đặt sửa khi nháp/mở; POS không sửa khi đã có phiếu trả; hóa đơn giao hàng chỉ sửa trước lấy hàng và giữ nguyên tiền/tồn. Chuyển từ phiếu đặt giữ snapshot, kể cả trường null lịch sử. Phiếu trả đọc người bán hóa đơn gốc, không quy cho người lập phiếu trả.

- AC-EMP-31 / TC-EMP-31: `seller-snapshots.test.ts` kiểm tên trùng, lọc ID, inactive vẫn tìm được, tên snapshot không thay đổi.
- AC-EMP-34 / TC-EMP-34: cùng test kiểm rename nhân viên, snapshot cũ và ID; người lập độc lập, Admin đổi có audit, Staff bị 403, origin sai 403.
- AC-EMP-37 / TC-EMP-37: cùng test kiểm ngừng nhân viên trên vận đơn chờ lấy hàng không đổi trạng thái/tiền/tồn; vẫn lọc được; kiểm chuyển phiếu đặt và trả hàng POS theo seller gốc.

Giới hạn: lọc một ID mỗi lần theo plan 153.1, chưa có lọc nhiều người bán; dữ liệu nhân sự thật/triển khai production ngoài phạm vi. Báo cáo tổng hợp seller theo các báo cáo chặng sau, chưa đánh dấu kiểm đầy đủ theo báo cáo lịch sử ngoài danh sách chứng từ.

Kiểm chứng local: 2/2 HTTP integration, 1/1 Chromium E2E (seller-workspace, POS chọn seller, lọc ID, Admin sửa, GET đối chiếu), không skip/flaky. E2E thêm vào booking-group 6 test; CI tổng chưa chạy trên PR.

REV03: Chỉ tài khoản của chính người thao tác được dùng làm seller fallback khi chưa có hồ sơ nhân viên; tài khoản lịch sử khác chỉ tra cứu theo ID, không đưa username đăng nhập ra danh mục. Kiểm tra quyền sửa và sự tồn tại phiếu trả thực hiện sau khi khóa chứng từ bằng câu truy vấn riêng trong READ COMMITTED. Kiểm tra seller ID cũ là optimistic check: nếu 409, giao diện tải lại chứng từ để người dùng kiểm tra trước khi sửa lại; không phải version lịch sử (không phát hiện ABA). Không ghi tiền hoặc tồn kho. AC-EMP-34 còn phần báo cáo tổng hợp seller ID, chuyển chặng 154+; trả giao hàng đọc seller gốc theo vận đơn/hóa đơn, không ghi bản sao seller trên phiếu trả.

REV03 verification: seller-snapshots HTTP 3/3 passed (real return transaction waits on stock balance, correction waits on return invoice lock via pg_blocking_pids; correction 409 and original seller retained), Staff fallback and private username regression passed. Targeted ESLint, server/web typechecks and diff check passed. Original seller Chromium 1/1 passed before review correction; integrated suite to reverify.
