# SCR-SETTINGS-STORE-001 — Thiết lập Thông tin cửa hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn · tích hợp v1.7 · 06/12/2026**

Chủ dự án đã xác nhận toàn bộ 64 đề xuất trong session; 4 mục Pending giữ nguyên. 2 ảnh được nêu trong TXT nguồn, không coi đây là lần kiểm chứng lại ảnh KiotViet. Mã SCR là mã quản lý tài liệu đề xuất do nguồn chưa cấp mã màn hình.

Nguồn: [TXT gốc — nguyên byte](../../../01-reference-analysis/thiet-lap/recovered-v1.7/thong-tin-cua-hang-source.txt). Dòng TXT đánh số từ 1; các trạng thái Draft/PROPOSED trong TXT là lịch sử trước xác nhận. [Tham chiếu v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/thong-tin-cua-hang.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Phạm vi và giao diện chung (01–08)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Chỉ chủ shop được truy cập và chỉnh sửa trang này. | 39 |
| 02 | Hệ thống chỉ có một hồ sơ thông tin cửa hàng. | 40 |
| 03 | Không có chức năng tạo thêm hoặc xóa cửa hàng. | 41 |
| 04 | Bỏ trường Hạn sử dụng vì đây là phần mềm riêng của shop. | 42 |
| 05 | Giữ địa chỉ truy cập dưới dạng chỉ đọc, lấy từ cấu hình triển khai hệ thống. | 43 |
| 06 | Quốc gia mặc định và cố định là Việt Nam. | 44 |
| 07 | Tên cửa hàng khởi tạo mặc định là Mya Cosmetics. | 45 |
| 08 | Giữ bố cục tổng quan và popup Chỉnh sửa tương tự ảnh tham chiếu. | 46 |

### Thông tin cửa hàng (09–18)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 09 | Tên cửa hàng là trường bắt buộc. | 50 |
| 10 | Tên cửa hàng tối đa 150 ký tự. | 51 |
| 11 | Tự động loại bỏ khoảng trắng thừa ở đầu và cuối. | 52 |
| 12 | Không chấp nhận tên chỉ chứa khoảng trắng. | 53 |
| 13 | Số điện thoại không bắt buộc khi lưu hồ sơ cửa hàng. | 54 |
| 14 | Số điện thoại hỗ trợ định dạng 0 và +84, kiểm tra hợp lệ khi nhập. | 55 |
| 15 | Không yêu cầu xác thực OTP khi thay đổi số điện thoại liên hệ. | 56 |
| 16 | Số điện thoại cửa hàng độc lập với số điện thoại đăng nhập của chủ shop. | 57 |
| 17 | Thay đổi tên cửa hàng không làm thay đổi tên tài khoản hoặc đường dẫn truy cập. | 58 |
| 18 | Trường chưa có dữ liệu hiển thị chữ “Chưa có”. | 59 |

### Quản lý logo cửa hàng (19–28)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 19 | Cho phép tải lên một logo đại diện của cửa hàng. | 63 |
| 20 | Dung lượng tối đa 2MB như ảnh tham chiếu. | 64 |
| 21 | Hỗ trợ định dạng JPG, JPEG, PNG và WebP. | 65 |
| 22 | Kiểm tra định dạng và dung lượng ở cả Frontend và Backend. | 66 |
| 23 | Hiển thị ảnh xem trước trước khi xác nhận thay đổi. | 67 |
| 24 | Giữ nguyên tỷ lệ ảnh, không kéo giãn logo. | 68 |
| 25 | Cho phép thay thế logo hiện tại. | 69 |
| 26 | Cho phép xóa logo và trở về ảnh đại diện mặc định của hệ thống. | 70 |
| 27 | Nếu tải ảnh thất bại thì giữ nguyên logo cũ. | 71 |
| 28 | Không sử dụng logo KiotViet làm ảnh mặc định. | 72 |

### Quản lý địa chỉ (29–38)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 29 | Giữ trường địa chỉ chi tiết. | 76 |
| 30 | Địa chỉ chi tiết tối đa 500 ký tự. | 77 |
| 31 | Giữ dropdown Tỉnh/Thành phố. | 78 |
| 32 | Giữ dropdown Phường/Xã. | 79 |
| 33 | Danh sách Phường/Xã phụ thuộc Tỉnh/Thành phố đã chọn. | 80 |
| 34 | Cho phép tìm kiếm địa danh có dấu và không dấu. | 81 |
| 35 | Khi đổi Tỉnh/Thành phố, tự xóa Phường/Xã không còn phù hợp. | 82 |
| 36 | Dùng chung nguồn danh mục địa giới hành chính với Khách hàng, Nhà cung cấp và Vận đơn. | 83 |
| 37 | Cho phép lưu hồ sơ khi chưa có địa chỉ; kiểm tra riêng các trường bắt buộc khi thực hiện nghiệp vụ giao hàng. | 84 |
| 38 | Không tích hợp bản đồ, GPS hoặc xác định vị trí tự động. | 85 |

### Popup chỉnh sửa (39–46)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 39 | Nhấn Chỉnh sửa mở popup như ảnh 2. | 89 |
| 40 | Tự động điền thông tin hiện tại của cửa hàng. | 90 |
| 41 | Nút Lưu chỉ khả dụng khi dữ liệu hợp lệ và có thay đổi. | 91 |
| 42 | Nút Bỏ qua không lưu dữ liệu. | 92 |
| 43 | Khi đóng popup có thay đổi chưa lưu, hiển thị xác nhận. | 93 |
| 44 | Sau khi lưu thành công, đóng popup và cập nhật giao diện ngay. | 94 |
| 45 | Nếu lưu thất bại, giữ nguyên nội dung đang nhập để người dùng thử lại. | 95 |
| 46 | Chặn việc gửi yêu cầu lưu nhiều lần liên tiếp. | 96 |

### Liên kết với các module khác (47–56)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 47 | Thông tin cửa hàng là nguồn dữ liệu tập trung dùng chung toàn hệ thống. | 100 |
| 48 | Logo được cung cấp cho module Mẫu in. | 101 |
| 49 | Tên cửa hàng được cung cấp cho mẫu in hóa đơn bán hàng. | 102 |
| 50 | Tên, điện thoại và địa chỉ được cung cấp cho mẫu in phiếu nhập hàng, trả hàng và trả hàng nhập. | 103 |
| 51 | Thông tin cửa hàng được cung cấp cho mẫu in phiếu thu, phiếu chi. | 104 |
| 52 | Tên cửa hàng được cung cấp cho tiêu đề các báo cáo. | 105 |
| 53 | Thông tin cửa hàng được dùng làm thông tin người gửi mặc định khi tạo giao hàng. | 106 |
| 54 | Thay đổi thông tin không làm thay đổi dữ liệu người gửi đã lưu trong vận đơn cũ. | 107 |
| 55 | Thay đổi thông tin không ảnh hưởng tồn kho, giá vốn, công nợ, doanh thu hoặc giá trị giao dịch lịch sử. | 108 |
| 56 | Không tự động đồng bộ sang website bán hàng Mya Cosmetics khi chưa có đặc tả tích hợp riêng. | 109 |

### Phân quyền và an toàn dữ liệu (57–64)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 57 | Backend kiểm tra quyền chủ shop, không chỉ ẩn nút trên giao diện. | 113 |
| 58 | Nhân viên được sử dụng thông tin cửa hàng trong các nghiệp vụ mà họ có quyền thực hiện. | 114 |
| 59 | Ghi lịch sử mỗi lần cập nhật thông tin cửa hàng. | 115 |
| 60 | Lưu giá trị trước và sau khi thay đổi. | 116 |
| 61 | Lưu người thực hiện và thời gian thay đổi. | 117 |
| 62 | Ghi lịch sử tải lên, thay thế và xóa logo. | 118 |
| 63 | Không ghi lịch sử thay đổi nếu dữ liệu không thực sự thay đổi. | 119 |
| 64 | Nếu hai phiên chỉnh sửa cùng lúc, cảnh báo khi dữ liệu đã được cập nhật bởi phiên khác để tránh ghi đè. | 120 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| PENDING-01 | Giao diện thực tế khi nhấn Chọn ảnh đại diện. | Pending | 143 |
| PENDING-02 | Giao diện sau khi đã tải logo và thao tác thay thế, xóa logo. | Pending | 144 |
| PENDING-03 | Vị trí, kích thước và cách hiển thị logo trên từng mẫu in. | Pending | 145 |
| PENDING-04 | Khi in lại chứng từ cũ, sử dụng thông tin cửa hàng hiện tại hay thông tin tại thời điểm tạo chứng từ. | Pending | 146 |

## 3. Tích hợp và giới hạn

Câu 47–56: một nguồn thông tin cửa hàng; không hồi tố người gửi vận đơn, không tự đồng bộ storefront. PENDING-03/04 về cách hiện logo và thông tin cửa hàng khi in lại giữ nguyên; quy tắc Mẫu in về dữ liệu chứng từ lịch sử không tự giải quyết snapshot nhận diện cửa hàng. Câu 05 địa chỉ truy cập chỉ đọc, không đổi tên miền.

[SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md) · [Dependency Register](../../../07-management/dependency-register.md). Không tự đóng Pending, chưa kiểm thử ứng dụng.

## 4. Feature ID có trong nguồn

| Mã | Tên chức năng |
|---|---|
| FT-SET-STORE-001 | Xem thông tin cửa hàng |
| FT-SET-STORE-002 | Cập nhật thông tin cửa hàng |
| FT-SET-STORE-003 | Quản lý logo cửa hàng |
| FT-SET-STORE-004 | Quản lý thông tin địa chỉ |
| FT-SET-STORE-005 | Đồng bộ thông tin với các module liên quan |
| FT-SET-STORE-006 | Phân quyền và lịch sử thay đổi |
