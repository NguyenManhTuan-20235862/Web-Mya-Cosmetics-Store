# SCR-SETTINGS-CASH-001 — Thiết lập Sổ quỹ

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn · tích hợp v1.7 · 06/12/2026**

Chủ dự án đã xác nhận toàn bộ 68 đề xuất trong session; 8 mục Pending giữ nguyên. 6 ảnh được nêu trong TXT nguồn, không coi đây là lần kiểm chứng lại ảnh KiotViet. Mã SCR là mã quản lý tài liệu đề xuất do nguồn chưa cấp mã màn hình.

Nguồn: [TXT gốc — nguyên byte](../../../01-reference-analysis/thiet-lap/recovered-v1.7/so-quy-source.txt). Dòng TXT đánh số từ 1; các trạng thái Draft/PROPOSED trong TXT là lịch sử trước xác nhận. [Tham chiếu v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/so-quy.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Phạm vi và quyền truy cập (01–08)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Chỉ chủ shop/Admin được truy cập Thiết lập Sổ quỹ. | 76 |
| 02 | Nút bánh răng tại trang Sổ quỹ mở trực tiếp Thiết lập → Sổ quỹ. | 77 |
| 03 | Nhân viên không có quyền thiết lập thì không hiển thị nút bánh răng. | 78 |
| 04 | Kiểm tra quyền truy cập ở cả frontend và backend. | 79 |
| 05 | Giữ chức năng quản lý nhiều tài khoản ngân hàng. | 80 |
| 06 | Bỏ hoàn toàn tab Ví điện tử. | 81 |
| 07 | Bỏ tab Phạm vi áp dụng và cột Phạm vi áp dụng. | 82 |
| 08 | Tất cả tài khoản ngân hàng được quản lý trong phạm vi cửa hàng duy nhất. | 83 |

### Danh sách tài khoản ngân hàng (09–17)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 09 | Hiển thị tiêu đề Quản lý tài khoản thu chi. | 87 |
| 10 | Hiển thị tổng số tài khoản ngân hàng đã đăng ký. | 88 |
| 11 | Giữ nút + Thêm tài khoản. | 89 |
| 12 | Danh sách gồm 6 cột: Số tài khoản, Ngân hàng, Chủ tài khoản, Ghi chú, Trạng thái, Thao tác. | 90 |
| 13 | Mỗi tài khoản ngân hàng là một dòng riêng biệt. | 91 |
| 14 | Sắp xếp mặc định theo thời gian tạo mới nhất. | 92 |
| 15 | Có hai trạng thái: Đang hoạt động và Ngừng hoạt động. | 93 |
| 16 | Khi chưa có tài khoản, hiển thị “Chưa thêm tài khoản ngân hàng”. | 94 |
| 17 | Không hiển thị số dư thực tế tại ngân hàng trên trang này; số dư theo hệ thống được xem tại Sổ quỹ. | 95 |

### Thêm tài khoản ngân hàng (18–32)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 18 | Nhấn + Thêm tài khoản mở popup. | 118 |
| 19 | Số tài khoản là trường bắt buộc. | 119 |
| 20 | Lưu số tài khoản dưới dạng chuỗi để giữ số 0 ở đầu. | 120 |
| 21 | Không sử dụng trường kiểu số có dấu tăng giảm. | 121 |
| 22 | Ngân hàng là trường bắt buộc. | 122 |
| 23 | Danh sách ngân hàng sử dụng dropdown có tìm kiếm. | 123 |
| 24 | Danh mục ngân hàng được quản lý tập trung trong hệ thống. | 124 |
| 25 | Tên chủ tài khoản là trường bắt buộc. | 125 |
| 26 | Ghi chú không bắt buộc. | 126 |
| 27 | Cho phép đăng ký nhiều tài khoản thuộc cùng một ngân hàng. | 127 |
| 28 | Không cho phép trùng cặp ngân hàng và số tài khoản. | 128 |
| 29 | Không yêu cầu mật khẩu ngân hàng, OTP, PIN hoặc thông tin đăng nhập ngân hàng. | 129 |
| 30 | Không tự động xác minh tên chủ tài khoản thông qua ngân hàng. | 130 |
| 31 | Tài khoản mới mặc định Đang hoạt động. | 131 |
| 32 | Lưu thành công thì đóng popup, cập nhật danh sách và thông báo thành công. | 132 |

### Chỉnh sửa, ngừng hoạt động và xóa (33–45)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 33 | Có thao tác Chỉnh sửa tài khoản. | 136 |
| 34 | Sử dụng lại form thêm tài khoản khi chỉnh sửa. | 137 |
| 35 | Nếu tài khoản chưa phát sinh giao dịch, cho phép chỉnh sửa toàn bộ thông tin. | 138 |
| 36 | Nếu đã phát sinh giao dịch, không cho sửa ngân hàng và số tài khoản. | 139 |
| 37 | Cho phép sửa tên chủ tài khoản và ghi chú. | 140 |
| 38 | Khi muốn thay đổi số tài khoản đã phát sinh giao dịch, phải tạo tài khoản mới. | 141 |
| 39 | Có thao tác Ngừng hoạt động. | 142 |
| 40 | Hiển thị popup xác nhận trước khi ngừng hoạt động. | 143 |
| 41 | Tài khoản ngừng hoạt động không xuất hiện trong danh sách chọn tài khoản của giao dịch mới. | 144 |
| 42 | Tài khoản ngừng hoạt động vẫn xuất hiện trong lịch sử, báo cáo và bộ lọc Sổ quỹ. | 145 |
| 43 | Không cho ngừng hoạt động khi tài khoản còn số dư theo sổ khác 0 hoặc giao dịch đang chờ xử lý liên quan. | 146 |
| 44 | Cho phép kích hoạt lại tài khoản đã ngừng hoạt động. | 147 |
| 45 | Chỉ được xóa tài khoản chưa từng được tham chiếu bởi giao dịch, chưa có số dư đầu kỳ và không có nghiệp vụ liên quan. | 148 |

### Liên kết với các module khác (46–57)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 46 | Tất cả module sử dụng chung một danh mục tài khoản ngân hàng. | 187 |
| 47 | Không lưu danh mục ngân hàng riêng tại từng module. | 188 |
| 48 | Khi chọn Chuyển khoản, hiển thị danh sách tài khoản ngân hàng đang hoạt động. | 189 |
| 49 | Đề xuất bắt buộc chọn tài khoản khi xác nhận một khoản thu hoặc chi bằng chuyển khoản mới. | 190 |
| 50 | Nếu chưa có tài khoản, hiển thị thông báo và hướng dẫn thiết lập. | 191 |
| 51 | Nút + Thêm tài khoản tại POS chỉ cho phép chủ shop/Admin thực hiện. | 192 |
| 52 | Tài khoản được tạo thành công sẽ có thể chọn ngay trong các giao dịch mới. | 193 |
| 53 | Tạo tài khoản ngân hàng không đồng nghĩa với phát sinh phiếu thu hoặc phiếu chi. | 194 |
| 54 | Số dư theo sổ của tài khoản mới mặc định bằng 0. | 195 |
| 55 | Nếu có số dư đầu kỳ, ghi nhận thông qua nghiệp vụ số dư đầu kỳ đã quy định trong baseline Sổ quỹ. | 196 |
| 56 | Mỗi tài khoản ngân hàng có số dư theo sổ độc lập. | 197 |
| 57 | Tổng quỹ tổng hợp quỹ tiền mặt và toàn bộ số dư tài khoản ngân hàng, kể cả tài khoản ngừng hoạt động nếu có dữ liệu số dư. | 198 |

### An toàn dữ liệu và quy tắc nghiệp vụ (58–68)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 58 | Tạo, sửa hoặc ngừng hoạt động tài khoản không làm thay đổi tồn kho. | 202 |
| 59 | Không ảnh hưởng đến giá vốn hàng hóa. | 203 |
| 60 | Không tự động làm thay đổi doanh thu, lợi nhuận hoặc công nợ. | 204 |
| 61 | Không thay đổi thông tin tài khoản đã được lưu trên chứng từ lịch sử. | 205 |
| 62 | Không tự động chuyển các giao dịch cũ sang tài khoản mới. | 206 |
| 63 | Chuyển khoản được xác nhận thủ công theo quy trình thanh toán đã duyệt. | 207 |
| 64 | Không tự động hoàn thành hóa đơn khi khách chuyển khoản. | 208 |
| 65 | Ghi lịch sử thao tác khi tạo, sửa, ngừng hoạt động, kích hoạt lại và xóa tài khoản. | 209 |
| 66 | Lịch sử thao tác lưu người thực hiện, thời gian, dữ liệu trước và sau. | 210 |
| 67 | Kiểm tra trùng tài khoản tại backend và chống tạo trùng khi nhấn Lưu nhiều lần. | 211 |
| 68 | Nếu lưu thất bại, giữ nguyên dữ liệu đã nhập để người dùng sửa hoặc thử lại. | 212 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| P01 | Giao diện danh sách khi đã có tài khoản ngân hàng. | Pending | 217 |
| P02 | Dropdown danh sách ngân hàng thực tế. | Pending | 218 |
| P03 | Menu thao tác của tài khoản đã tạo. | Pending | 219 |
| P04 | Form chỉnh sửa tài khoản ngân hàng thực tế. | Pending | 220 |
| P05 | Popup xác nhận xóa tài khoản. | Pending | 221 |
| P06 | Hành vi ngừng hoạt động và kích hoạt lại trên KiotViet. | Pending | 222 |
| P07 | Giao diện chọn tài khoản trong các giao dịch chuyển khoản. | Pending | 223 |
| P08 | Quy tắc ánh xạ thanh toán bằng thẻ và các giao dịch lịch sử chưa gắn tài khoản. | Pending | 224 |

## 3. Tích hợp và giới hạn

Câu 06 và 57: không có ví điện tử mới; tổng quỹ = tiền mặt + số dư theo sổ của các tài khoản ngân hàng, gồm tài khoản ngừng hoạt động nếu còn dữ liệu. Quy tắc mapping thẻ và dữ liệu lịch sử P08 vẫn Pending; không tự xóa hoặc chuyển lịch sử. Câu 49: bắt buộc chọn tài khoản khi xác nhận thu/chi chuyển khoản mới. Câu 01/51 không mở rộng quyền cho Admin bổ sung khi gate owner/Admin chưa giải quyết.

[SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md) · [Dependency Register](../../../07-management/dependency-register.md). Không tự đóng Pending, chưa kiểm thử ứng dụng.
