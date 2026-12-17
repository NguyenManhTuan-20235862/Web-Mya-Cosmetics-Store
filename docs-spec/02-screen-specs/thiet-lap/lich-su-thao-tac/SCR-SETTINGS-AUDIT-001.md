# Thiết lập → Lịch sử thao tác — SCR-SETTINGS-AUDIT-001

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn — nguyên văn đề xuất đã duyệt.**

Nguồn: cuộc trò chuyện Mya Cosmetics, ngày 05/12/2026. Chủ dự án xác nhận toàn bộ 105 đề xuất; các ảnh và chức năng còn thiếu giữ Pending. Nội dung bảng dưới đây được chép từ các đề xuất hiển thị trong hội thoại, giữ số thứ tự.

## 1. Nguồn tham chiếu và phạm vi

- [Bản phục hồi quan sát v1.2](../../../01-reference-analysis/thiet-lap/recovered-v1.2/lich-su-thao-tac.md) (lưu lịch sử, không phải nguồn ưu tiên cho nội dung đã phục hồi).
- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md).
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md).
- Chưa thiết kế kỹ thuật hoàn chỉnh, chưa kiểm thử ứng dụng, chưa triển khai.

## 2. Danh sách quyết định nguyên văn — CONFIRMED

### A. Phạm vi và phân quyền

| Câu | Nội dung |
|---:|---|
| 01 | Đặt màn hình trong Thiết lập → Dữ liệu → Lịch sử thao tác. |
| 02 | Chỉ chủ shop được truy cập màn hình này. |
| 03 | Nhân viên không được cấp quyền xem lịch sử thao tác toàn hệ thống. |
| 04 | Kiểm tra quyền truy cập tại Backend, không chỉ ẩn menu. |
| 05 | Ghi nhận cả thao tác của chủ shop và nhân viên. |
| 06 | Ghi nhận tác vụ tự động của hệ thống có ảnh hưởng đến nghiệp vụ. |
| 07 | Lịch sử thao tác luôn được kích hoạt, không có nút bật/tắt. |
| 08 | Không quản lý lịch sử theo chi nhánh. |
| 09 | Không có chức năng sửa, xóa lịch sử trên giao diện. |
| 10 | Không hỗ trợ hoàn tác giao dịch trực tiếp từ lịch sử thao tác. |

### B. Giao diện danh sách

| Câu | Nội dung |
|---:|---|
| 11 | Giữ bố cục tổng thể như ảnh 1. |
| 12 | Mặc định hiển thị 4 cột: Nhân viên, Tính năng, Thời gian, Chi tiết. |
| 13 | Sắp xếp thao tác mới nhất lên đầu. |
| 14 | Hiển thị thời gian đến giây, định dạng `dd/MM/yyyy HH:mm:ss`. |
| 15 | Sử dụng múi giờ Việt Nam UTC+7. |
| 16 | Hiển thị tên nhân viên thay vì chỉ hiển thị tên đăng nhập. |
| 17 | Hiển thị nhãn Hệ thống đối với thao tác tự động. |
| 18 | Nhân viên đã ngừng hoạt động vẫn xuất hiện trong lịch sử. |
| 19 | Mặc định 20 dòng/trang. |
| 20 | Cho phép chọn 10, 20, 50 hoặc 100 dòng/trang. |
| 21 | Có trạng thái loading, không có dữ liệu và lỗi tải dữ liệu. |
| 22 | Có thể tải lại danh sách mà không làm mất bộ lọc. |

### C. Bộ lọc và tìm kiếm

| Câu | Nội dung |
|---:|---|
| 23 | Nút Lọc mở sidebar như ảnh 3. |
| 24 | Sidebar bộ lọc mặc định đóng. |
| 25 | Tìm kiếm theo từ khóa trong nội dung thao tác. |
| 26 | Hỗ trợ tìm theo mã chứng từ hoặc mã đối tượng bị thay đổi. |
| 27 | Tìm kiếm tiếng Việt có dấu và không dấu. |
| 28 | Bộ lọc nhân viên cho phép chọn nhiều người. |
| 29 | Bao gồm cả nhân viên đã ngừng hoạt động và tác nhân Hệ thống. |
| 30 | Bộ lọc tính năng cho phép chọn nhiều tính năng. |
| 31 | Chỉ hiển thị tính năng thuộc phạm vi dự án. |
| 32 | Bộ lọc thao tác cho phép chọn nhiều loại thao tác. |
| 33 | Mặc định thời gian là Hôm nay. |
| 34 | Có Hôm nay, Hôm qua, 7 ngày qua, Tháng này, Tháng trước. |
| 35 | Cho phép tùy chỉnh khoảng ngày. |
| 36 | Cho phép chọn Toàn thời gian. |
| 37 | Kiểm tra ngày bắt đầu không lớn hơn ngày kết thúc. |
| 38 | Điều kiện OR trong cùng nhóm bộ lọc, AND giữa các nhóm. |
| 39 | Nút Đặt lại khôi phục bộ lọc mặc định. |
| 40 | Nút Đóng chỉ đóng sidebar, không xóa bộ lọc đang áp dụng. |
| 41 | Khi thay đổi bộ lọc, danh sách quay về trang đầu tiên. |

### D. Tùy chỉnh cột

| Câu | Nội dung |
|---:|---|
| 42 | Giữ menu tùy chỉnh cột như ảnh 4. |
| 43 | Có tổng cộng 6 cột: Nhân viên, Tính năng, Thời gian, Chi tiết, Thao tác, Địa chỉ IP. |
| 44 | Cột Thao tác và Địa chỉ IP mặc định ẩn. |
| 45 | Loại bỏ hoàn toàn cột Chi nhánh. |
| 46 | Phải giữ tối thiểu một cột hiển thị. |
| 47 | Lưu cấu hình hiển thị theo tài khoản. |
| 48 | Tái sử dụng chức năng tùy chỉnh cột chung của các module trước. |

### E. Chi tiết lịch sử thao tác

| Câu | Nội dung |
|---:|---|
| 49 | Nhấn vào một dòng để mở chi tiết ngay dưới dòng đó. |
| 50 | Chỉ mở chi tiết một bản ghi tại một thời điểm. |
| 51 | Nhấn lại dòng đang mở để thu gọn. |
| 52 | Hiển thị tab Chi tiết như ảnh 2. |
| 53 | Hiển thị đầy đủ nội dung thay đổi, không cắt ngắn trong phần chi tiết. |
| 54 | Đối với thao tác chỉnh sửa, hiển thị giá trị cũ → giá trị mới. |
| 55 | Nếu thay đổi nhiều trường, mỗi trường hiển thị trên một dòng. |
| 56 | Hiển thị mã chứng từ hoặc đối tượng liên quan nếu có. |
| 57 | Cho phép điều hướng đến chứng từ liên quan khi còn tồn tại và có quyền truy cập. |
| 58 | Nếu đối tượng đã bị xóa hoặc ngừng hoạt động, lịch sử vẫn được giữ nguyên. |

### F. Danh mục thao tác cần ghi nhận

| Câu | Nội dung |
|---:|---|
| 59 | Ghi nhận tạo mới dữ liệu. |
| 60 | Ghi nhận chỉnh sửa dữ liệu. |
| 61 | Ghi nhận xóa dữ liệu đối với chức năng cho phép xóa. |
| 62 | Ghi nhận hủy chứng từ. |
| 63 | Ghi nhận hoàn thành và xác nhận giao dịch. |
| 64 | Ghi nhận ngừng hoạt động và kích hoạt lại. |
| 65 | Ghi nhận import và export file. |
| 66 | Ghi nhận thay đổi giá bán, bảng giá và giá vốn. |
| 67 | Ghi nhận điều chỉnh tồn kho và hoàn thành kiểm kho. |
| 68 | Ghi nhận thu tiền, chi tiền, hoàn tiền và thanh toán công nợ. |
| 69 | Ghi nhận điều chỉnh công nợ. |
| 70 | Ghi nhận thay đổi trạng thái giao hàng. |
| 71 | Ghi nhận tạo tài khoản, khóa tài khoản, đặt lại mật khẩu. |
| 72 | Ghi nhận tạo, sửa vai trò và thay đổi phân quyền. |
| 73 | Ghi nhận thay đổi tất cả thiết lập nghiệp vụ. |
| 74 | Ghi nhận bật, tắt và thay đổi ngày khóa sổ. |
| 75 | Ghi nhận đăng nhập thành công, thất bại và sự kiện xác thực bảo mật quan trọng. |
| 76 | Không ghi nhận thao tác thông thường như cuộn trang, tìm kiếm, lọc hoặc mở popup. |

### G. Xuất file

| Câu | Nội dung |
|---:|---|
| 77 | Giữ nút Xuất file trên thanh công cụ. |
| 78 | Hỗ trợ định dạng Excel `.xlsx`. |
| 79 | Xuất toàn bộ kết quả phù hợp bộ lọc, không giới hạn trang hiện tại. |
| 80 | File xuất bao gồm đầy đủ 6 cột lịch sử, không phụ thuộc cấu hình ẩn cột. |
| 81 | Yêu cầu xác thực lại mật khẩu chủ shop trước khi xuất lịch sử. |
| 82 | Chính thao tác xuất file lịch sử cũng được ghi Audit Log. |
| 83 | Không xuất file chứa mật khẩu, OTP, token hoặc dữ liệu xác thực bí mật. |
| 84 | Bảo vệ nội dung Excel khỏi Formula Injection. |

### H. Dữ liệu, bảo mật và yêu cầu kỹ thuật

| Câu | Nội dung |
|---:|---|
| 85 | Mỗi bản ghi lịch sử có ID duy nhất. |
| 86 | Lưu ID người thực hiện và tên hiển thị tại thời điểm thao tác. |
| 87 | Khi nhân viên đổi tên, lịch sử cũ không bị ghi đè. |
| 88 | Lưu thời gian thực hiện do Backend xác định. |
| 89 | Phân biệt thời gian thực hiện thao tác với ngày nghiệp vụ của chứng từ. |
| 90 | Lưu địa chỉ IP từ nguồn đáng tin cậy tại Backend. |
| 91 | Lưu dữ liệu trước và sau khi chỉnh sửa dưới dạng có cấu trúc. |
| 92 | Chỉ ghi nhận những trường thực sự thay đổi. |
| 93 | Không lưu mật khẩu thô, OTP, access token, refresh token hoặc session cookie. |
| 94 | Che thông tin cá nhân và thông tin tài khoản ngân hàng nhạy cảm khi không cần thiết. |
| 95 | Ghi nhận lịch sử tại Backend, không phụ thuộc Frontend gửi nội dung log. |
| 96 | Giao dịch nghiệp vụ quan trọng và sự kiện audit phải được lưu nhất quán, không để thất lạc lịch sử khi giao dịch thành công. |
| 97 | Giao dịch thất bại không được ghi thành thao tác thành công; sự kiện bảo mật thất bại được ghi riêng. |
| 98 | Chống tạo bản ghi trùng lặp khi retry giao dịch. |
| 99 | Liên kết các thao tác phát sinh từ cùng một giao dịch bằng mã tham chiếu chung. |
| 100 | Tạo chỉ mục phục vụ tìm kiếm theo thời gian, người dùng, tính năng và thao tác. |
| 101 | Dữ liệu lịch sử được phân trang tại Backend. |
| 102 | Không cho tài khoản ứng dụng thông thường cập nhật hoặc xóa bản ghi audit đã tạo. |
| 103 | Sao lưu dữ liệu lịch sử cùng dữ liệu hệ thống. |
| 104 | Chưa tự động xóa lịch sử khi chưa có chính sách lưu trữ được phê duyệt. |
| 105 | Không xây dựng riêng hệ thống SIEM hoặc giám sát bảo mật doanh nghiệp phức tạp. |

## 3. Pending

| Mã | Nội dung | Trạng thái |
|---|---|---|
| P01 | Dropdown chọn nhân viên. | Pending |
| P02 | Dropdown chọn tính năng. | Pending |
| P03 | Dropdown chọn thao tác. | Pending |
| P04 | Dropdown lựa chọn thời gian. | Pending |
| P05 | Tooltip nút `i` cạnh bộ lọc thời gian. | Pending |
| P06 | File Excel thực tế khi xuất lịch sử. | Pending |
| P07 | Chi tiết lịch sử của các loại giao dịch khác. | Pending |
| P08 | Chính sách lưu trữ, lưu trữ dài hạn và thời hạn bảo quản lịch sử. | Pending |
| P09 | Ma trận ánh xạ mã sự kiện audit với toàn bộ feature ID trong baseline hiện có. | Pending |

Câu 72 được giữ nguyên; phạm vi vai trò phải đối chiếu với Quản lý người dùng (vai trò cố định Admin/Staff); không suy ra quyền tạo/sửa vai trò tùy chỉnh.

## 4. Giới hạn bản cập nhật

Chỉ phục hồi nội dung đã xác nhận. Chưa thực hiện bước đối chiếu toàn bộ mâu thuẫn, chuẩn hóa danh mục AC/TC hay đóng dependency.
