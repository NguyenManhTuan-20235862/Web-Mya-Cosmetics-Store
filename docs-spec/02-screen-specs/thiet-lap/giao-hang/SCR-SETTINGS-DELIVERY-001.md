# SCR-SETTINGS-DELIVERY-001 — Thiết lập Giao hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn · tích hợp v1.7 · 06/12/2026**

Chủ dự án đã xác nhận toàn bộ 52 đề xuất trong session; 6 mục Pending giữ nguyên. 3 ảnh được nêu trong TXT nguồn, không coi đây là lần kiểm chứng lại ảnh KiotViet. Mã SCR là mã quản lý tài liệu đề xuất do nguồn chưa cấp mã màn hình.

Nguồn: [TXT gốc — nguyên byte](../../../01-reference-analysis/thiet-lap/recovered-v1.7/giao-hang-source.txt). Dòng TXT đánh số từ 1; các trạng thái Draft/PROPOSED trong TXT là lịch sử trước xác nhận. [Tham chiếu v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/giao-hang.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Phạm vi và điều hướng (01–09)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Giữ trang Thiết lập → Giao hàng. | 63 |
| 02 | Chỉ chủ shop được truy cập và thay đổi thiết lập. | 64 |
| 03 | Giữ bố cục chung của module Thiết lập. | 65 |
| 04 | Nút cài đặt tại những trang giao hàng liên quan điều hướng đến trang này. | 66 |
| 05 | Giữ chức năng Quản lý giao hàng luôn bật, không cho phép tắt. | 67 |
| 06 | Giữ nút Xem chi tiết để mở popup thiết lập. | 68 |
| 07 | Không tích hợp cổng vận chuyển bên ngoài. | 69 |
| 08 | Không quản lý cấu hình theo chi nhánh. | 70 |
| 09 | Loại bỏ các đường dẫn hướng dẫn, quảng cáo và dịch vụ riêng của KiotViet. | 71 |

### Thiết lập chế độ bán hàng mặc định (10–19)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 10 | Giữ checkbox mặc định chọn Bán giao hàng. | 75 |
| 11 | Giá trị mặc định ban đầu là tắt. | 76 |
| 12 | Khi bật, thao tác tạo hóa đơn thông thường sẽ ưu tiên chế độ Bán giao hàng. | 77 |
| 13 | Áp dụng tương tự khi tạo phiếu đặt hàng mới. | 78 |
| 14 | Nhân viên vẫn có thể chuyển sang Bán nhanh hoặc Bán thường nếu nghiệp vụ cho phép. | 79 |
| 15 | Không ghi đè chế độ khi người dùng đã chủ động chọn một chế độ bán hàng. | 80 |
| 16 | Thiết lập chỉ ảnh hưởng giao dịch mới. | 81 |
| 17 | Không thay đổi các tab giao dịch đang mở. | 82 |
| 18 | Không ảnh hưởng đến hóa đơn và phiếu đặt hàng đã lưu. | 83 |
| 19 | Việc chọn Bán giao hàng cho phiếu đặt hàng không làm giữ hàng hoặc trừ tồn kho. | 84 |

### Loại bỏ các tính năng tích hợp (20–27)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 20 | Bỏ kích hoạt Cổng vận chuyển KiotViet. | 88 |
| 21 | Bỏ thông tin đăng ký người gửi cho cổng vận chuyển. | 89 |
| 22 | Bỏ số điện thoại nhận OTP vận chuyển. | 90 |
| 23 | Bỏ email nhận thông tin vận chuyển từ cổng. | 91 |
| 24 | Bỏ yêu cầu thanh toán đối soát qua KiotViet. | 92 |
| 25 | Bỏ yêu cầu xuất hóa đơn điện tử qua KiotViet. | 93 |
| 26 | Không yêu cầu đăng ký hoặc xác thực tài khoản hãng vận chuyển. | 94 |
| 27 | Giữ nguyên quản lý COD và phí vận chuyển thủ công theo baseline. | 95 |

### Xử lý đơn chuyển hoàn và tồn kho (28–39)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 28 | Bắt buộc xác nhận thực nhận hàng chuyển hoàn. | 116 |
| 29 | Không cho chủ shop tắt cơ chế xác nhận thực nhận. | 117 |
| 30 | Thay đổi trạng thái giao hàng không tự động cộng lại tồn kho nếu chưa thực nhận hàng. | 118 |
| 31 | Chỉ hoàn tồn đối với hàng đã thực sự xuất kho trước đó. | 119 |
| 32 | Hỗ trợ ghi nhận số lượng thực nhận theo từng SKU. | 120 |
| 33 | Không hoàn tồn vượt số lượng đã xuất và chưa được hoàn. | 121 |
| 34 | Hàng mất hoặc hư hỏng không được tự động cộng vào tồn khả dụng. | 122 |
| 35 | Không tự động hoàn tiền chỉ vì đơn chuyển hoàn. | 123 |
| 36 | Không tự động xác nhận đã thu COD khi giao thành công. | 124 |
| 37 | Không tạo trùng giao dịch hoàn tồn khi xác nhận nhiều lần. | 125 |
| 38 | Đồng bộ dữ liệu liên quan giữa Hóa đơn, Vận đơn, Quản lý giao hàng và Kho. | 126 |
| 39 | Tái sử dụng nghiệp vụ xuất kho, hoàn kho đã đặc tả, không xây dựng cơ chế riêng tại trang Thiết lập. | 127 |

### Lưu thiết lập, phân quyền và an toàn dữ liệu (40–52)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 40 | Thiết lập áp dụng chung cho toàn bộ cửa hàng. | 131 |
| 41 | Lưu cấu hình tại backend, không chỉ lưu trên trình duyệt. | 132 |
| 42 | Nút Lưu xác nhận các thay đổi. | 133 |
| 43 | Nút Bỏ qua và dấu X không lưu thay đổi. | 134 |
| 44 | Cảnh báo nếu đóng popup khi có thay đổi chưa lưu. | 135 |
| 45 | Hiển thị thông báo khi lưu thành công hoặc thất bại. | 136 |
| 46 | Chặn thao tác lưu liên tục gây trùng yêu cầu. | 137 |
| 47 | Kiểm tra quyền thay đổi thiết lập tại backend. | 138 |
| 48 | Nhân viên không được thay đổi cấu hình thông qua API. | 139 |
| 49 | Ghi lịch sử thao tác gồm người thực hiện, thời gian, giá trị trước và sau. | 140 |
| 50 | Thay đổi thiết lập không tự tạo giao dịch kho, sổ quỹ, hóa đơn hoặc vận đơn. | 141 |
| 51 | Khi tải cấu hình thất bại, không tự ý ghi đè bằng giá trị mặc định. | 142 |
| 52 | Các quy trình nghiệp vụ chi tiết chưa được xác nhận tiếp tục để Pending. | 143 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| PENDING-01 | Giao diện xác nhận thực nhận hàng chuyển hoàn. | Pending | 147 |
| PENDING-02 | Giao diện xử lý hàng chuyển hoàn bị thiếu, mất hoặc hư hỏng. | Pending | 148 |
| PENDING-03 | Quy trình chi tiết hoàn tiền và xử lý COD khi chuyển hoàn. | Pending | 149 |
| PENDING-04 | Xử lý phí vận chuyển phát sinh khi chuyển hoàn. | Pending | 150 |
| PENDING-05 | Các điều kiện chuyển trạng thái và posting kho chưa chốt tại baseline Vận đơn. | Pending | 151 |
| PENDING-06 | Giao diện thông báo và xử lý lỗi thực tế chưa có ảnh. | Pending | 152 |

## 3. Tích hợp và giới hạn

Câu 05: luôn bật giao hàng; câu 10–19: mặc định Bán giao hàng tắt, chỉ tác động giao dịch mới. Câu 28–39: xác nhận thực nhận, hoàn tồn theo SKU đã xuất đủ điều kiện, không tự thu COD/hoàn tiền. Mốc xuất kho SFB và state machine Vận đơn vẫn áp dụng; PENDING-01–06 và G01/G04/G05 không đóng.

[SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md) · [Dependency Register](../../../07-management/dependency-register.md). Không tự đóng Pending, chưa kiểm thử ứng dụng.
