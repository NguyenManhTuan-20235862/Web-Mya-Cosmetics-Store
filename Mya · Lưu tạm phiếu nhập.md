Chủ shop dùng giao diện Mya hiện có để tra cứu hoặc tạo nhà cung cấp, lưu phiếu nhập tạm, mở lại và sửa trên cùng mã phiếu.

# Phạm vi

- Dùng bố cục nhập hàng có sẵn và nối luồng trên web kho đã đăng nhập. Chủ shop có đủ quyền tìm/tạo nhà cung cấp và lưu/xem/sửa phiếu trong đợt này. Quyền được xác thực ở API.

- Tra cứu nhà cung cấp đang hoạt động hoặc tạo ngay trên form. Giữ các dòng hàng khi đóng form tạo nhà cung cấp.

- Lưu tạm với ít nhất một dòng hợp lệ. Cho để trống nhà cung cấp và đơn giá. Giữ giá 0 khác với giá chưa nhập.

- Mở phiếu từ danh sách, sửa rồi lưu trên cùng mã. Tồn, thẻ kho, giá vốn, công nợ và sổ quỹ giữ nguyên khi lưu tạm hoặc lưu lại.

# Kế hoạch triển khai

**1. Chốt hợp đồng nghiệp vụ và quyền.** Đối chiếu màn nhập hàng hiện có với SCR-PUR-IMP-001/002 và BR-IMP2-04/05/31/35/41. Liệt kê trường nào có thể trống, trường nào phải hợp lệ khi có giá trị và điều kiện được sửa theo trạng thái. Backend xác định đúng tài khoản Chủ shop từ danh tính đã xác thực, có quyền tìm/tạo nhà cung cấp và lưu/xem/sửa phiếu tạm trong mốc này. Giữ quyền theo từng hành động để bổ sung Staff sau. Kiểm chứng bằng bảng quyền và các ví dụ phiếu mới, phiếu có giá 0 và phiếu mở lại.

**2. Thiết kế dữ liệu và tương thích phiếu cũ.** Bổ sung dữ liệu nhà cung cấp và liên kết bằng ID. Giữ tên đã lưu trên phiếu cũ, tránh tự ghép theo tên; chỉ ghép dữ liệu lịch sử khi có căn cứ. Lưu nhà cung cấp và đơn giá chưa nhập dưới dạng null, giữ giá 0 là giá hợp lệ. Chốt phiên bản phiếu và cách nhận biết lần lưu lặp. Chuẩn bị migration thử trên dữ liệu cũ và đường lùi tương thích trước khi cho phiên bản mới ghi dữ liệu nullable.

**3. Làm API tìm và tạo nhà cung cấp.** Tìm nhà cung cấp đang hoạt động theo mã, tên hoặc điện thoại. Form dùng chung có thể tạo ngay trong phiếu, trả về ID để chọn ngay và giữ thông tin các dòng đang nhập. Theo spec, tên là trường bắt buộc; mã do hệ thống sinh và ổn định. Kiểm tra quyền Chủ shop ở API và thử tìm, tạo, chọn ngay nhà cung cấp mới.

**4. Làm API tạo, đọc chi tiết và cập nhật phiếu tạm.** Cập nhật `docs/openapi.yaml` trước, rồi sinh lại `@mya/api-client`. Lần lưu đầu cấp một mã phiếu. Mở và sửa giữ cùng ID, mã và trạng thái DRAFT. Lưu đầu phiếu và các dòng trong một transaction, xử lý gửi lại sau timeout và từ chối phiên bản cũ thay vì ghi đè. Kiểm tra trạng thái, quyền và dữ liệu ở server. Rà mọi đường gọi hoàn thành hiện có để phiếu mới chưa đủ điều kiện không ghi sổ qua API cũ. Kiểm chứng quyền, null/0, rollback khi lỗi và tính tương thích của phiếu cũ.

**5. Nối giao diện hiện có vào route đã đăng nhập.** Tận dụng bố cục form nhập hàng đang có. Nối tìm/chọn/tạo nhà cung cấp, nhập các dòng, lưu tạm, mở lại từ danh sách, sửa và lưu lại. Sau khi lưu thành công, mở chi tiết thật từ API. Khi chờ lưu, ngăn gửi lặp. Khi lỗi, giữ dữ liệu; khi rời form đã sửa, hỏi trước khi bỏ thay đổi. Kiểm tra thao tác bàn phím, tiêu điểm khi mở/đóng hộp thoại, trạng thái trống/lỗi và màn hình hẹp.

**6. Kiểm thử, review và bàn giao.** Kiểm thử PostgreSQL với dữ liệu cũ và ca lưu/sửa mới, UI Playwright cho form, và E2E đăng nhập Chủ shop → lập phiếu → lưu → tải lại → sửa → lưu lại. Thử thiếu quyền, phiên cũ, mất kết nối và gửi lại. Đối chiếu trước/sau để xác nhận lưu tạm giữ nguyên tồn, thẻ kho, giá vốn, công nợ và sổ quỹ. Chạy lint, typecheck, build, test unit, integration, UI và E2E phù hợp sau khi xem script. Dùng dữ liệu local/test, ghi lại kết quả, kiểm tra diff, caller và phương án migration/rollback trước bàn giao.

# Tiêu chí nghiệm thu

- Chủ shop tạo hoặc chọn được nhà cung cấp ngay trên phiếu. Sau khi lưu, phiếu có mã và xuất hiện trong danh sách.

- Phiếu có ít nhất một dòng hợp lệ, có thể thiếu nhà cung cấp hoặc giá. Tải lại vẫn thấy dữ liệu trống đúng chỗ, và giá 0 giữ nguyên.

- Chủ shop mở lại, bổ sung thông tin và lưu trên cùng mã. Một lần gửi lại không tạo phiếu trùng; sửa từ dữ liệu cũ có thông báo xung đột.

- Tài khoản ngoài quyền bị chặn tại API. Phiếu cũ vẫn đọc được. Lưu tạm và lưu lại giữ nguyên các số dư nghiệp vụ.

# Theo dõi khi triển khai

Chi tiết kiểu dữ liệu, cách cấp quyền Chủ shop và phương án migration sẽ được xác minh theo schema hiện có trước khi viết mã. AC/TC trọng tâm là IMP2-19, IMP2-20 và IMP2-24. Phạm vi giao diện dựa trên các thao tác lưu tạm trong spec; các phần phụ thuộc nghiệp vụ ghi sổ hoặc còn Pending được đối chiếu ở bước thiết kế.

# Dời sang đợt hoàn thành phiếu

Đợt hoàn thành phiếu xử lý quy đổi đơn vị khi ghi kho, giá vốn, công nợ, phiếu chi và các quy tắc ghi sổ liên quan. Phân quyền Staff là mốc riêng. Các nhánh Pending tiếp tục theo spec. Trong mốc lưu tạm, kiểm tra API hoàn thành hiện có để phiếu chưa đủ điều kiện được chặn trước khi ghi nghiệp vụ.
