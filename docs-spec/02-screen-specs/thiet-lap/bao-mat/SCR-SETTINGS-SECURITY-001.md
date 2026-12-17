# Thiết lập → Bảo mật — SCR-SETTINGS-SECURITY-001

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn — nguyên văn đề xuất đã duyệt.**

Nguồn: cuộc trò chuyện Mya Cosmetics, ngày 05/12/2026. Chủ dự án xác nhận toàn bộ 70 đề xuất; các ảnh và chức năng còn thiếu giữ Pending. Nội dung bảng dưới đây được chép từ các đề xuất hiển thị trong hội thoại, giữ số thứ tự.

## 1. Nguồn tham chiếu và phạm vi

- [Bản phục hồi quan sát v1.2](../../../01-reference-analysis/thiet-lap/recovered-v1.2/bao-mat.md) (lưu lịch sử, không phải nguồn ưu tiên cho nội dung đã phục hồi).
- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md).
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md).
- Chưa thiết kế kỹ thuật hoàn chỉnh, chưa kiểm thử ứng dụng, chưa triển khai.

## 2. Danh sách quyết định nguyên văn — CONFIRMED

### A. Giao diện và quyền truy cập

| Câu | Nội dung |
|---:|---|
| 01 | Giữ bố cục trang Bảo mật như ảnh tham chiếu. |
| 02 | Chỉ Admin được truy cập trang Thiết lập Bảo mật. |
| 03 | Staff không được tự thay đổi chính sách bảo mật toàn hệ thống. |
| 04 | Giữ chức năng tìm kiếm thiết lập chung. |
| 05 | Hiển thị trạng thái bật/tắt của từng thiết lập. |
| 06 | Thay đổi thiết lập phải được Backend xác nhận mới cập nhật giao diện. |
| 07 | Khi thay đổi chính sách bảo mật phải xác thực lại tài khoản Admin. |
| 08 | Nếu lưu thất bại, khôi phục trạng thái công tắc trước đó. |

### B. Xác thực khi xuất file

| Câu | Nội dung |
|---:|---|
| 09 | Giữ chức năng xác thực khi xuất file. |
| 10 | Mặc định bật để bảo vệ dữ liệu cửa hàng. |
| 11 | Áp dụng cho cả Admin và Staff. |
| 12 | Áp dụng khi xuất danh sách Hàng hóa. |
| 13 | Áp dụng khi xuất danh sách Khách hàng. |
| 14 | Áp dụng khi xuất Hóa đơn, Đặt hàng và Trả hàng. |
| 15 | Áp dụng khi xuất Nhà cung cấp, Nhập hàng và Trả hàng nhập. |
| 16 | Áp dụng khi xuất Kiểm kho và Thiết lập giá nếu có chức năng xuất file. |
| 17 | Áp dụng khi xuất Vận đơn và Quản lý giao hàng. |
| 18 | Áp dụng khi xuất dữ liệu Sổ quỹ và Công nợ. |
| 19 | Áp dụng cho cả 7 loại Báo cáo đã nằm trong phạm vi dự án. |
| 20 | Áp dụng cho mọi định dạng xuất dữ liệu được hỗ trợ. |
| 21 | Áp dụng cho cả xuất toàn bộ và xuất các bản ghi được chọn. |
| 22 | Yêu cầu nhập mật khẩu của chính tài khoản đang đăng nhập. |
| 23 | Không yêu cầu Staff nhập mật khẩu của chủ shop. |
| 24 | Nhập sai mật khẩu thì không được xuất file. |
| 25 | Đề xuất giới hạn 5 lần xác thực sai, khóa xác thực xuất file trong 15 phút và áp dụng giới hạn chống dò mật khẩu. |
| 26 | Mỗi yêu cầu xuất file phải xác thực riêng. |
| 27 | Không áp dụng cho thao tác in chứng từ thông thường đã được cấp quyền. |
| 28 | Xác thực mật khẩu không thay thế quyền xuất file. |
| 29 | Backend phải kiểm tra cả quyền và kết quả xác thực trước khi tạo hoặc cung cấp file. |
| 30 | Khi tắt thiết lập, người dùng vẫn phải có quyền xuất file tương ứng. |

### C. Xác thực hai lớp (2FA)

| Câu | Nội dung |
|---:|---|
| 31 | Giữ chức năng xác thực hai lớp. |
| 32 | Admin được thiết lập chính sách bắt buộc 2FA cho Staff. |
| 33 | Tài khoản chủ shop bắt buộc thiết lập 2FA. |
| 34 | Đề xuất mặc định bật yêu cầu 2FA cho Staff khi đưa hệ thống vào sử dụng. |
| 35 | Sử dụng TOTP thay cho OTP qua SMS. |
| 36 | Hỗ trợ các ứng dụng Authenticator tương thích TOTP. |
| 37 | Mỗi tài khoản có một khóa bí mật xác thực riêng. |
| 38 | Hỗ trợ quét mã QR để đăng ký ứng dụng xác thực. |
| 39 | Hỗ trợ nhập khóa thiết lập thủ công nếu không quét được QR. |
| 40 | Phải nhập đúng mã xác thực để hoàn tất đăng ký 2FA. |
| 41 | Mã xác thực gồm 6 chữ số, thay đổi sau mỗi 30 giây. |
| 42 | Không cho phép sử dụng lại mã đã xác thực thành công. |
| 43 | Kiểm tra mật khẩu trước khi chuyển sang bước nhập mã 2FA. |
| 44 | Nếu Staff chưa thiết lập 2FA khi chính sách bắt buộc được bật, yêu cầu thiết lập trước khi truy cập nghiệp vụ. |
| 45 | Giới hạn số lần nhập sai mã xác thực và chống thử mã liên tục. |
| 46 | Không sử dụng câu hỏi bảo mật để thay thế yếu tố xác thực thứ hai. |
| 47 | Cung cấp mã khôi phục dùng một lần khi thiết lập 2FA. |
| 48 | Mã khôi phục phải được lưu dưới dạng băm và không hiển thị lại sau khi cấp. |
| 49 | Khi tạo bộ mã khôi phục mới, bộ mã cũ mất hiệu lực. |
| 50 | Việc đổi phương thức xác thực phải xác thực lại bằng mật khẩu và yếu tố thứ hai hiện tại hoặc qua quy trình khôi phục an toàn. |

### D. Thiết bị tin cậy và phiên đăng nhập

| Câu | Nội dung |
|---:|---|
| 51 | Cho phép Staff ghi nhớ thiết bị sau khi xác thực 2FA thành công. |
| 52 | Thiết bị tin cậy có thời hạn tối đa 30 ngày. |
| 53 | Không tự động đánh dấu thiết bị là tin cậy. |
| 54 | Đăng nhập trên trình duyệt hoặc thiết bị mới phải xác thực lại 2FA. |
| 55 | Không chỉ dựa vào địa chỉ IP để nhận diện thiết bị tin cậy. |
| 56 | Sử dụng token thiết bị tin cậy có thời hạn và có thể thu hồi. |
| 57 | Đổi mật khẩu hoặc đặt lại 2FA sẽ thu hồi các phiên và thiết bị tin cậy trước đó. |
| 58 | Ngừng hoạt động tài khoản sẽ thu hồi toàn bộ phiên đăng nhập. |
| 59 | Admin có quyền buộc Staff đăng xuất khỏi tất cả thiết bị. |
| 60 | Thiết bị tin cậy không được dùng để bỏ qua xác thực đối với thao tác bảo mật quan trọng của Admin. |

### E. An toàn dữ liệu và xử lý nghiệp vụ

| Câu | Nội dung |
|---:|---|
| 61 | Mật khẩu lưu dưới dạng băm an toàn, ưu tiên Argon2id. |
| 62 | Khóa bí mật TOTP được mã hóa khi lưu trữ. |
| 63 | Không lưu mật khẩu, OTP hoặc mã khôi phục trong log. |
| 64 | Toàn bộ giao tiếp xác thực sử dụng HTTPS khi triển khai thực tế. |
| 65 | Mọi thay đổi chính sách bảo mật phải ghi lịch sử thao tác. |
| 66 | Lưu lịch sử đăng nhập thành công, thất bại và các sự kiện xác thực quan trọng. |
| 67 | Lưu lịch sử xuất file gồm người xuất, thời gian, module, phạm vi dữ liệu và kết quả. |
| 68 | Không cho Staff chỉnh sửa hoặc xóa nhật ký bảo mật. |
| 69 | Thay đổi thiết lập bảo mật không làm thay đổi dữ liệu hàng hóa, tồn kho, đơn hàng, công nợ hoặc doanh thu. |
| 70 | Tắt yêu cầu 2FA bắt buộc cho Staff không tự động xóa phương thức 2FA đã đăng ký của từng tài khoản. |

## 3. Pending

| Mã | Nội dung | Trạng thái |
|---|---|---|
| P01 | Popup xác thực khi xuất file | Pending |
| P02 | Popup khi bật xác thực hai lớp | Đã có ảnh tham chiếu KiotViet; UI Mya chưa xác nhận riêng |
| P03 | Giao diện đăng ký TOTP | Pending |
| P04 | Giao diện nhập mã xác thực khi đăng nhập | Pending |
| P05 | Quản lý thiết bị tin cậy | Pending |
| P06 | Quản lý mã khôi phục | Pending |
| P07 | Khôi phục 2FA cho Staff | Pending |
| P08 | Khôi phục 2FA cho Admin | Pending |
| P09 | Giao diện và hợp đồng dữ liệu quản lý phiên đăng nhập | Pending |
| P10 | Cấu hình kỹ thuật giới hạn xác thực và lưu trữ bí mật | Pending |

Ảnh bổ sung sau khi duyệt 70 đề xuất: KiotViet gửi mã xác thực cho chủ shop qua app quản lý; nút Bỏ qua/Đã hiểu. Phương án Mya giữ TOTP theo các câu đã duyệt. Nội dung popup Mya là đề xuất riêng, không đánh dấu đã duyệt. QR đăng ký TOTP không phải QR thanh toán.

## 4. Giới hạn bản cập nhật

Chỉ phục hồi nội dung đã xác nhận. Chưa thực hiện bước đối chiếu toàn bộ mâu thuẫn, chuẩn hóa danh mục AC/TC hay đóng dependency.
