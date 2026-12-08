# Thiết lập → Quản lý người dùng — phục hồi nội dung theo số câu

> **Lịch sử:** thay bằng [SCR-SETTINGS-USER-001](../../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) v1.8 có đủ văn bản từng câu. Không dùng bản phục hồi này thay spec hiện hành.

**APPROVAL RECORDED / NUMBERED SUMMARY ONLY — không phải bản nguyên văn hoặc đặc tả chính thức.**

Nguồn: cuộc trò chuyện Mya Cosmetics, ngày 05/12/2026. Chủ dự án xác nhận toàn bộ 90 đề xuất; các ảnh và chức năng còn thiếu giữ Pending. Bảng dưới đây là bản diễn đạt lại theo số câu từ tóm lược ngữ cảnh còn truy xuất được; chưa xác minh nguyên văn từng dòng và tiêu đề nhóm.

## 1. Nguồn tham chiếu và phạm vi

- [Bản phục hồi quan sát v1.2](quan-ly-nguoi-dung.md) (lưu lịch sử, không phải nguồn ưu tiên cho nội dung đã phục hồi).
- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md).
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md).
- Chưa thiết kế kỹ thuật hoàn chỉnh, chưa kiểm thử ứng dụng, chưa triển khai.

## 2. Tóm lược các đề xuất đã được duyệt — cần đối chiếu nguyên văn

### A. Phạm vi

| Câu | Nội dung |
|---:|---|
| 01 | Chỉ chủ shop/Admin được truy cập. |
| 02 | Tái sử dụng dữ liệu nhân viên. |
| 03 | Nhân viên có thể chưa có tài khoản đăng nhập. |
| 04 | Mỗi nhân viên tối đa một tài khoản. |
| 05 | Staff liên kết với nhân viên. |
| 06 | ID nội bộ bất biến. |
| 07 | Không quản lý chi nhánh. |
| 08 | Không sử dụng chung tài khoản. |
| 09 | Sử dụng một hệ thống xác thực. |

### B. Danh sách

| Câu | Nội dung |
|---:|---|
| 10 | Mặc định tab Tài khoản người dùng. |
| 11 | Cột mặc định tên hiển thị, tên đăng nhập, điện thoại, vai trò, trạng thái. |
| 12 | Cột tùy chọn email, sinh nhật, địa chỉ, khu vực, phường/xã, ghi chú. |
| 13 | Cấu hình cột theo tài khoản. |
| 14 | Giữ ít nhất một cột. |
| 15 | Nhãn Tôi cho tài khoản hiện tại. |
| 16 | Phân biệt Admin và Staff. |
| 17 | Trạng thái hoạt động và ngừng hoạt động. |
| 18 | Thao tác hàng loạt Pending. |

### C. Tìm kiếm và lọc

| Câu | Nội dung |
|---:|---|
| 19 | Tìm theo tên và tên đăng nhập. |
| 20 | Tìm theo điện thoại và email. |
| 21 | Tìm kiếm không phân biệt dấu tiếng Việt. |
| 22 | Lọc Admin/Staff. |
| 23 | Lọc tất cả/hoạt động/ngừng hoạt động. |
| 24 | Mặc định đang hoạt động. |
| 25 | Đặt lại mặc định; đóng giữ bộ lọc áp dụng. |

### D. Tạo tài khoản

| Câu | Nội dung |
|---:|---|
| 26 | Nút Tạo tài khoản. |
| 27 | Chọn nhân viên hiện có chưa có tài khoản. |
| 28 | Cho tạo nhân viên đồng thời, tái sử dụng form. |
| 29 | Tên hiển thị từ hồ sơ nhân viên. |
| 30 | Tên đăng nhập bắt buộc. |
| 31 | Tên đăng nhập duy nhất, không phân biệt hoa thường. |
| 32 | Mật khẩu và nhập lại bắt buộc khi Admin đặt mật khẩu. |
| 33 | Hai mật khẩu phải khớp. |
| 34 | Hiện/ẩn mật khẩu. |
| 35 | Điện thoại/email tùy chọn theo hồ sơ nhân viên. |
| 36 | Sinh nhật/địa chỉ/ghi chú tái sử dụng hồ sơ. |
| 37 | Mặc định vai trò Staff. |
| 38 | Staff chưa có quyền nghiệp vụ cho tới khi Admin cấp. |
| 39 | Đổi mật khẩu do Admin cấp ở lần đăng nhập đầu. |

### E. Vòng đời tài khoản

| Câu | Nội dung |
|---:|---|
| 40 | Admin chỉnh sửa tài khoản Staff. |
| 41 | Đồng bộ hồ sơ. |
| 42 | Không hiển thị mật khẩu hiện tại. |
| 43 | Dùng đặt lại mật khẩu. |
| 44 | Ngừng hoạt động/kích hoạt lại. |
| 45 | Thu hồi phiên khi ngừng hoạt động. |
| 46 | Không xóa cứng tài khoản có lịch sử. |
| 47 | Nhân viên nghỉ việc bị ngừng đăng nhập; kích hoạt lại nhân viên không tự kích hoạt login. |
| 48 | Không ngừng/xóa/hạ quyền Admin đang hoạt động cuối cùng. |

### F. Vai trò và quyền

| Câu | Nội dung |
|---:|---|
| 49 | Giữ tab Vai trò để xem thông tin. |
| 50 | Chỉ hai vai trò. |
| 51 | Admin có toàn bộ quyền trong phạm vi. |
| 52 | Quyền Staff cấp theo tài khoản. |
| 53 | Không tạo/sửa/sao chép/xóa vai trò tùy chỉnh. |
| 54 | Cơ chế bổ sung Admin Pending. |
| 55 | Nhóm checkbox quyền. |
| 56 | Mở rộng/thu gọn. |
| 57 | Checkbox ba trạng thái. |
| 58 | Chọn tất cả chỉ áp dụng quyền Staff hợp lệ. |
| 59 | Điều hướng nhanh đến nhóm quyền. |
| 60 | Tìm kiếm quyền. |

### G. Quyền nghiệp vụ

| Câu | Nội dung |
|---:|---|
| 61 | Dashboard tách quyền doanh thu, tồn kho, khách hàng, chi phí, hoạt động. |
| 62 | Hàng hóa: xem, tạo, sửa, import, export và thao tác đã duyệt. |
| 63 | Bảng giá: xem, sửa, tạo, hàng loạt theo ràng buộc chỉ Admin đã duyệt. |
| 64 | Kiểm kho: xem, tạo, nháp, cân bằng, hủy, export. |
| 65 | NCC: xem, tạo, sửa, trạng thái. |
| 66 | Công nợ NCC: xem, thanh toán, điều chỉnh. |
| 67 | Nhập hàng và trả hàng nhập: chứng từ và hành động tách riêng. |
| 68 | Đặt hàng: xem, tạo, sửa, xử lý, hủy theo baseline. |
| 69 | Hóa đơn: xem, bán, sửa, hủy, in, export. |
| 70 | Trả hàng: xem, tạo, đổi hàng, xác nhận hoàn tiền và thao tác đã duyệt. |
| 71 | Vận đơn và giao hàng: xem, cập nhật trạng thái, in, export. |
| 72 | Khách hàng: xem, tạo, sửa, địa chỉ, trạng thái. |
| 73 | Công nợ khách: xem, thanh toán, phân bổ, điều chỉnh. |
| 74 | Sổ quỹ: xem, tạo phiếu thu/chi, sửa, hủy, in, export. |

### H. Báo cáo và giới hạn quyền

| Câu | Nội dung |
|---:|---|
| 75 | Phân quyền riêng bảy loại báo cáo. |
| 76 | Lợi nhuận tách khỏi doanh thu. |
| 77 | Giá vốn, giá nhập cuối và công nợ có quyền riêng. |
| 78 | Quyền export tách quyền xem. |
| 79 | Staff chỉ thấy giao dịch của mình nếu không có quyền xem người khác. |
| 80 | Tách quyền xem và sửa giao dịch người khác. |
| 81 | Quyền không vượt quy tắc nghiệp vụ, trạng thái và khóa sổ. |

### I. Bảo mật

| Câu | Nội dung |
|---:|---|
| 82 | Không tự thay đổi quyền. |
| 83 | Backend kiểm tra tất cả API được bảo vệ. |
| 84 | Chặn URL trái quyền. |
| 85 | Thay đổi quyền có hiệu lực cả phiên hiện tại. |
| 86 | Audit tạo/sửa/cấp quyền/reset/ngừng/kích hoạt; không ghi mật khẩu. |
| 87 | MFA, rate limit, phiên và mật khẩu thuộc Thiết lập Bảo mật. |

### J. Phạm vi và lịch sử

| Câu | Nội dung |
|---:|---|
| 88 | Không cấp quyền cho module ngoài phạm vi. |
| 89 | Nhân viên ngừng hoạt động vẫn trong lịch sử/bộ lọc, không chọn cho chứng từ mới. |
| 90 | Tên nhân viên lịch sử dùng snapshot, không đổi khi đổi tên. |

## 3. Pending

| Mã | Nội dung | Trạng thái |
|---|---|---|
| P01 | Chi tiết tài khoản | Pending |
| P02 | Chỉnh sửa tài khoản | Pending |
| P03 | Popup ngừng hoạt động | Pending |
| P04 | Popup kích hoạt lại | Pending |
| P05 | UI đặt lại mật khẩu | Pending |
| P06 | Thao tác hàng loạt | Pending |
| P07 | Khung giờ truy cập | Pending |
| P08 | Chi tiết UI quyền con | Pending |
| P09 | Cơ chế thêm Admin | Pending |
| P10 | Ma trận quyền kỹ thuật và mapping API | Pending |

## 4. Giới hạn bản cập nhật

Chỉ phục hồi nội dung đã xác nhận. Chưa thực hiện bước đối chiếu toàn bộ mâu thuẫn, chuẩn hóa danh mục AC/TC hay đóng dependency.
