# SCR-SETTINGS-USER-001 — Thiết lập Quản lý người dùng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn · tích hợp v1.8 · 06/12/2026**

Chủ dự án đã xác nhận toàn bộ 90 đề xuất trong session; 10 mục Pending giữ nguyên. Mã SCR là mã quản lý tài liệu đề xuất do TXT chưa cấp mã màn hình. Không coi đây là lần kiểm chứng ảnh KiotViet.

Nguồn: [TXT gốc — nguyên byte](../../../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-nguoi-dung-source.txt). Dòng TXT đánh số từ 1; Draft/PROPOSED và tiến độ cũ trong TXT là lịch sử trước xác nhận. [Tham chiếu v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Kiến trúc và phạm vi quản lý (01–09)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Chỉ chủ shop/Admin được truy cập trang Quản lý người dùng. | 64 |
| 02 | Sử dụng chung dữ liệu nhân viên với module Nhân viên. | 65 |
| 03 | Một nhân viên có thể chưa có tài khoản đăng nhập. | 66 |
| 04 | Một nhân viên có tối đa một tài khoản đăng nhập. | 67 |
| 05 | Mỗi tài khoản Staff phải liên kết với một hồ sơ nhân viên. | 68 |
| 06 | Sử dụng ID nội bộ bất biến để liên kết dữ liệu, không sử dụng tên đăng nhập làm khóa liên kết. | 69 |
| 07 | Không quản lý tài khoản theo chi nhánh. | 70 |
| 08 | Không sử dụng chung tài khoản giữa nhiều nhân viên. | 71 |
| 09 | Không tạo hệ thống xác thực riêng cho từng module. | 72 |

### Danh sách tài khoản người dùng (10–18)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 10 | Mặc định mở tab Tài khoản người dùng. | 74 |
| 11 | Hiển thị 5 cột mặc định: Tên hiển thị, Tên đăng nhập, Điện thoại, Vai trò, Trạng thái. | 75 |
| 12 | Cho phép hiển thị thêm Email, Sinh nhật, Địa chỉ, Khu vực, Phường/Xã, Ghi chú. | 76 |
| 13 | Cài đặt cột được lưu theo tài khoản đang sử dụng. | 77 |
| 14 | Luôn phải có ít nhất một cột thông tin được hiển thị. | 78 |
| 15 | Tài khoản đang đăng nhập có nhãn Tôi. | 79 |
| 16 | Hiển thị rõ tài khoản Admin và Staff. | 80 |
| 17 | Sử dụng hai trạng thái tài khoản: Đang hoạt động và Ngừng hoạt động. | 81 |
| 18 | Chức năng chọn nhiều tài khoản và thao tác hàng loạt để Pending vì chưa có ảnh minh họa. | 82 |

### Bộ lọc và tìm kiếm (19–25)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 19 | Cho phép tìm kiếm theo tên hiển thị và tên đăng nhập. | 84 |
| 20 | Tìm kiếm bổ sung theo số điện thoại và email. | 85 |
| 21 | Tìm kiếm tên tiếng Việt có dấu và không dấu. | 86 |
| 22 | Bộ lọc vai trò gồm Admin và Staff. | 87 |
| 23 | Bộ lọc trạng thái gồm Tất cả, Đang hoạt động, Ngừng hoạt động. | 88 |
| 24 | Mặc định lọc tài khoản đang hoạt động. | 89 |
| 25 | Nút Đặt lại khôi phục bộ lọc mặc định; nút Đóng chỉ đóng sidebar, không xóa bộ lọc đang áp dụng. | 90 |

### Tạo tài khoản người dùng (26–39)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 26 | Giữ nút + Tạo tài khoản. | 92 |
| 27 | Cho phép chọn một nhân viên đã tồn tại nhưng chưa có tài khoản. | 93 |
| 28 | Cho phép tạo hồ sơ nhân viên mới đồng thời khi tạo tài khoản, tái sử dụng form và quy tắc của module Nhân viên. | 94 |
| 29 | Tên hiển thị lấy từ hồ sơ nhân viên. | 95 |
| 30 | Tên đăng nhập là trường bắt buộc. | 96 |
| 31 | Tên đăng nhập phải duy nhất, không phân biệt chữ hoa và chữ thường khi kiểm tra trùng. | 97 |
| 32 | Mật khẩu và nhập lại mật khẩu là hai trường bắt buộc khi tạo theo luồng mật khẩu do Admin cấp. | 98 |
| 33 | Hai mật khẩu phải trùng khớp. | 99 |
| 34 | Cho phép ẩn/hiện mật khẩu khi nhập. | 100 |
| 35 | Số điện thoại và email không bắt buộc, tuân theo quy tắc hồ sơ nhân viên đã chốt. | 101 |
| 36 | Sinh nhật, địa chỉ và ghi chú sử dụng chung dữ liệu hồ sơ nhân viên. | 102 |
| 37 | Tài khoản mới mặc định mang vai trò Staff. | 103 |
| 38 | Staff mới mặc định chưa có quyền nghiệp vụ, chỉ có các quyền được Admin cấp. | 104 |
| 39 | Bắt buộc nhân viên đổi mật khẩu do Admin cấp trong lần đăng nhập đầu tiên. | 105 |

### Chỉnh sửa và vòng đời tài khoản (40–48)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 40 | Admin được chỉnh sửa thông tin tài khoản nhân viên. | 107 |
| 41 | Thay đổi thông tin hồ sơ tại đây phải đồng bộ với module Nhân viên. | 108 |
| 42 | Không hiển thị lại mật khẩu hiện tại dưới bất kỳ hình thức nào. | 109 |
| 43 | Sử dụng chức năng đặt lại mật khẩu thay vì xem mật khẩu cũ. | 110 |
| 44 | Cho phép ngừng hoạt động và kích hoạt lại tài khoản Staff. | 111 |
| 45 | Ngừng tài khoản phải thu hồi các phiên đăng nhập đang tồn tại. | 112 |
| 46 | Không xóa cứng tài khoản đã phát sinh lịch sử giao dịch. | 113 |
| 47 | Khi nhân viên nghỉ việc, tài khoản liên kết phải bị vô hiệu hóa; kích hoạt lại hồ sơ không tự động cấp lại quyền đăng nhập. | 114 |
| 48 | Không cho phép vô hiệu hóa, xóa hoặc hạ quyền Admin hoạt động cuối cùng. | 115 |

### Quản lý vai trò và giao diện phân quyền (49–60)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 49 | Giữ tab Quản lý vai trò dưới dạng thông tin về hai vai trò hệ thống. | 117 |
| 50 | Chỉ sử dụng hai vai trò đăng nhập là Admin và Staff. | 118 |
| 51 | Admin có toàn quyền quản trị trong phạm vi chức năng đã triển khai. | 119 |
| 52 | Staff được cấp quyền riêng theo từng tài khoản. | 120 |
| 53 | Không tạo, sửa, sao chép hoặc xóa vai trò tùy chỉnh. | 121 |
| 54 | Để Pending cơ chế bổ sung tài khoản Admin khác ngoài chủ shop. | 122 |
| 55 | Giữ giao diện phân quyền dạng checkbox theo từng nhóm module giống ảnh tham chiếu. | 123 |
| 56 | Cho phép mở rộng và thu gọn từng nhóm quyền. | 124 |
| 57 | Checkbox nhóm có ba trạng thái: chưa chọn, chọn một phần và chọn toàn bộ. | 125 |
| 58 | Chọn toàn bộ chỉ áp dụng cho những quyền hợp lệ trong nhóm, không bao gồm quyền dành riêng cho Admin. | 126 |
| 59 | Có thanh điều hướng nhanh đến từng nhóm quyền. | 127 |
| 60 | Có ô tìm kiếm quyền theo tên chức năng. | 128 |

### Quyền nghiệp vụ của từng module (61–74)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 61 | Tổng quan: phân quyền riêng cho doanh thu, tồn kho, khách hàng, giá vốn và hoạt động gần đây. | 130 |
| 62 | Hàng hóa: tách quyền xem, tạo, chỉnh sửa, import, export và các thao tác khác đã được duyệt. | 131 |
| 63 | Thiết lập giá: tách quyền xem giá, sửa giá bán, tạo bảng giá và cập nhật giá hàng loạt; giữ các giới hạn Admin-only đã chốt. | 132 |
| 64 | Kiểm kho: tách quyền xem, tạo, lưu nháp, cân bằng kho, hủy phiếu và xuất file. | 133 |
| 65 | Nhà cung cấp: tách quyền xem, tạo, chỉnh sửa và quản lý trạng thái. | 134 |
| 66 | Công nợ nhà cung cấp: tách quyền xem, thanh toán và điều chỉnh công nợ. | 135 |
| 67 | Nhập hàng và Trả hàng nhập: phân quyền riêng theo từng loại chứng từ và hành động. | 136 |
| 68 | Đặt hàng: tách quyền xem, tạo, chỉnh sửa, xử lý và hủy theo baseline đã chốt. | 137 |
| 69 | Hóa đơn: tách quyền xem, bán hàng, chỉnh sửa, hủy, in và xuất file. | 138 |
| 70 | Trả hàng: tách quyền xem, tạo phiếu trả, đổi hàng, xác nhận hoàn tiền và các thao tác đã được duyệt. | 139 |
| 71 | Vận đơn và Quản lý giao hàng: tách quyền xem, cập nhật trạng thái, in và xuất file. | 140 |
| 72 | Khách hàng: tách quyền xem, tạo, chỉnh sửa, quản lý địa chỉ và trạng thái. | 141 |
| 73 | Công nợ khách hàng: tách quyền xem, thanh toán, phân bổ hóa đơn và điều chỉnh công nợ. | 142 |
| 74 | Sổ quỹ: tách quyền xem, tạo phiếu thu, tạo phiếu chi, chỉnh sửa, hủy, in và xuất file. | 143 |

### Báo cáo và quyền dữ liệu nhạy cảm (75–81)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 75 | Phân quyền độc lập cho từng loại trong 7 báo cáo đã phân tích. | 145 |
| 76 | Quyền xem báo cáo lợi nhuận phải độc lập với quyền xem báo cáo doanh thu. | 146 |
| 77 | Quyền xem giá vốn, giá nhập và dữ liệu công nợ phải được cấp riêng. | 147 |
| 78 | Quyền xuất dữ liệu không mặc nhiên được cấp khi có quyền xem. | 148 |
| 79 | Cho phép giới hạn Staff chỉ xem giao dịch do mình phụ trách nếu Admin không cấp quyền xem giao dịch của nhân viên khác. | 149 |
| 80 | Quyền xem giao dịch của người khác và quyền chỉnh sửa giao dịch của người khác phải tách riêng. | 150 |
| 81 | Việc cấp quyền không được vượt qua các quy tắc nghiệp vụ, trạng thái chứng từ hoặc giới hạn khóa sổ. | 151 |

### Bảo mật và kiểm soát quyền (82–87)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 82 | Nhân viên không được tự cấp hoặc thay đổi quyền của mình. | 153 |
| 83 | Backend phải kiểm tra quyền đối với mọi API được bảo vệ, không chỉ ẩn nút trên giao diện. | 154 |
| 84 | Nhân viên truy cập trực tiếp URL không có quyền phải bị từ chối. | 155 |
| 85 | Khi thay đổi quyền, hệ thống phải áp dụng quyền mới đối với cả phiên đăng nhập đang hoạt động. | 156 |
| 86 | Ghi lịch sử tạo tài khoản, chỉnh sửa, đổi quyền, đặt lại mật khẩu, ngừng và kích hoạt lại tài khoản; không ghi mật khẩu vào log. | 157 |
| 87 | Các thông số MFA, giới hạn đăng nhập sai, thời hạn phiên và chính sách mật khẩu sẽ được đặc tả tập trung tại trang Thiết lập → Bảo mật. | 158 |

### Đồng bộ toàn hệ thống (88–90)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 88 | Những chức năng đã loại khỏi phạm vi dự án không được xuất hiện trong danh sách phân quyền. | 160 |
| 89 | Nhân viên ngừng hoạt động vẫn được hiển thị trong bộ lọc lịch sử của hóa đơn, nhập hàng, kiểm kho, sổ quỹ và báo cáo; không được chọn cho giao dịch mới. | 161 |
| 90 | Không thay đổi tên nhân viên đã được lưu trong lịch sử giao dịch chỉ vì hồ sơ nhân viên hiện tại được đổi tên. | 162 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| P01 | Giao diện chi tiết khi nhấn vào một tài khoản | Pending | 239 |
| P02 | Form chỉnh sửa tài khoản | Pending | 240 |
| P03 | Popup ngừng hoạt động | Pending | 241 |
| P04 | Popup kích hoạt lại tài khoản | Pending | 242 |
| P05 | Giao diện đặt lại mật khẩu | Pending | 243 |
| P06 | Thao tác khi chọn nhiều tài khoản | Pending | 244 |
| P07 | Giới hạn truy cập theo ngày và khung giờ | Pending | 245 |
| P08 | Chi tiết các quyền con trong từng nhóm | Pending | 246 |
| P09 | Cơ chế bổ sung Admin | Pending | 247 |
| P10 | Ma trận quyền kỹ thuật đầy đủ và mapping API | Pending | 248 |

## 3. Tích hợp và giới hạn

Câu 01–09, 26–48: một nguồn hồ sơ nhân viên/tài khoản, vòng đời tài khoản và thu hồi phiên; câu 49–60: chỉ Admin/Staff, không tạo vai trò tùy chỉnh, Admin bổ sung Pending (54/P09). Không mở rộng quyền chủ shop cho Admin bổ sung khi chưa giải quyết gate. Câu 63 giữ giới hạn Admin-only về giá. Câu 61–90: quyền nghiệp vụ, dữ liệu nhạy cảm, export độc lập, quyền own/others, backend enforcement và log; không vượt khóa sổ. Ma trận quyền kỹ thuật/mapping API P10 vẫn Pending.

[SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md) · [Dependency Register](../../../07-management/dependency-register.md). Không tự đóng Pending; chưa kiểm thử ứng dụng.


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Nhóm Giao hàng và trả hàng gồm sáu quyền và phụ thuộc tại ADR; mặc định không cấp. Chỉ Admin cấp và thu hồi. Quyền đổi có hiệu lực từ yêu cầu API sau.
