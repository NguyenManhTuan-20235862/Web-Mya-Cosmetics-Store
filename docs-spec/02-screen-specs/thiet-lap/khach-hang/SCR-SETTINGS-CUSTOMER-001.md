# SCR-SETTINGS-CUSTOMER-001 — Thiết lập Khách hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**MOD-SETTINGS · Functional Baseline v1.0 giới hạn · Hợp nhất 06/12/2026**

Chủ dự án xác nhận trong lượt gửi 3 file: “bắt đầu với 3 mục đầu này đã , lưu ý là tôi đều đã đồng ý với đề xuất và để pending những ảnh và chức năng còn thiếu.” **66/66 quyết định CONFIRMED; 5 mã Pending gốc; 2 ảnh được nêu trong nguồn.** Mã SCR-SETTINGS-CUSTOMER-001 là mã tài liệu đề xuất khi hợp nhất; bản TXT không nêu mã. Không phải quyết định nghiệp vụ mới. Chưa triển khai, chưa UAT, không bật nghiệp vụ Pending.

Nguồn nguyên bản: [Thiết lập Khách hàng – Phân tích và.txt](../../../01-reference-analysis/thiet-lap/recovered-v1.6/khach-hang-source.txt) (SHA-256 `eb3c35d89bbc0ac323dd538f5dcd7c5cd26ad9e2d780def06422d603bb23cc34`). Nội dung v0.1 trong nguồn là lịch sử trước xác nhận. Bản tham chiếu cũ: [v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/khach-hang.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Phạm vi và cấu trúc trang (01–14)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Chỉ chủ shop được truy cập và thay đổi Thiết lập Khách hàng. | 66 |
| 02 | Nút bánh răng tại trang Khách hàng điều hướng trực tiếp đến Thiết lập Khách hàng. | 67 |
| 03 | Bỏ quản lý khách hàng theo chi nhánh. | 68 |
| 04 | Bỏ quản lý khách hàng theo người phụ trách. | 69 |
| 05 | Bỏ chức năng khách hàng đồng thời là nhà cung cấp. | 70 |
| 06 | Khách hàng và nhà cung cấp sử dụng hai hồ sơ và hai hệ thống công nợ độc lập. | 71 |
| 07 | Bỏ toàn bộ chức năng nhóm khách hàng. | 72 |
| 08 | Bỏ tích điểm thành viên. | 73 |
| 09 | Bỏ hệ thống khuyến mại tự động. | 74 |
| 10 | Bỏ Voucher. | 75 |
| 11 | Bỏ Coupon. | 76 |
| 12 | Bỏ mục Chăm sóc khách hàng nếu không còn chức năng nào bên trong. | 77 |
| 13 | Giữ bảng giá Ưu đãi và giảm giá hóa đơn theo baseline trước đó. | 78 |
| 14 | Bỏ điều kiện áp dụng bảng giá theo nhóm khách hàng trong Thiết lập giá để đồng bộ với phạm vi hiện tại. | 79 |

### Thiết lập thông tin bắt buộc (15–30)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 15 | Tên khách hàng luôn bắt buộc. | 83 |
| 16 | Không cho phép tắt thiết lập bắt buộc của tên khách hàng. | 84 |
| 17 | Cho phép bật/tắt bắt buộc nhập số điện thoại. | 85 |
| 18 | Cho phép bật/tắt bắt buộc nhập email. | 86 |
| 19 | Cho phép bật/tắt bắt buộc nhập giới tính. | 87 |
| 20 | Cho phép bật/tắt bắt buộc nhập ngày sinh. | 88 |
| 21 | Cho phép bật/tắt bắt buộc nhập địa chỉ. | 89 |
| 22 | Cho phép bật/tắt bắt buộc nhập Facebook. | 90 |
| 23 | Mặc định chỉ tên khách hàng là bắt buộc, giống ảnh tham chiếu. | 91 |
| 24 | Không hiển thị thiết lập bắt buộc cho nhóm khách hàng. | 92 |
| 25 | Khi số điện thoại bắt buộc, chỉ yêu cầu Điện thoại 1; Điện thoại 2 vẫn tùy chọn. | 93 |
| 26 | Khi địa chỉ bắt buộc, yêu cầu địa chỉ chính, tỉnh/thành phố và phường/xã hợp lệ. | 94 |
| 27 | Các trường tùy chọn nếu được nhập vẫn phải đáp ứng quy tắc kiểm tra dữ liệu tương ứng. | 95 |
| 28 | Không coi chuỗi rỗng hoặc toàn dấu cách là dữ liệu hợp lệ. | 96 |
| 29 | Không bắt buộc ảnh đại diện, ghi chú và thông tin xuất hóa đơn thông qua trang thiết lập này. | 97 |
| 30 | Không tự động điền dữ liệu giả vào những trường bắt buộc còn thiếu. | 98 |

### Phạm vi áp dụng thiết lập (31–44)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 31 | Áp dụng khi tạo khách hàng tại trang Khách hàng. | 102 |
| 32 | Áp dụng khi tạo khách hàng từ màn hình Bán nhanh. | 103 |
| 33 | Áp dụng khi tạo khách hàng từ màn hình Bán thường. | 104 |
| 34 | Áp dụng khi tạo khách hàng từ màn hình Bán giao hàng. | 105 |
| 35 | Áp dụng khi tạo khách hàng từ màn hình Đặt hàng. | 106 |
| 36 | Áp dụng tại các popup tạo khách hàng thuộc module khác. | 107 |
| 37 | Áp dụng khi Import file khách hàng. | 108 |
| 38 | Tất cả màn hình sử dụng chung quy tắc validation, không xây dựng các bộ quy tắc độc lập. | 109 |
| 39 | Khi thay đổi trường bắt buộc, không tự động sửa dữ liệu khách hàng cũ. | 110 |
| 40 | Khách hàng cũ thiếu thông tin vẫn được sử dụng trong giao dịch. | 111 |
| 41 | Khi chỉnh sửa hồ sơ khách hàng cũ, yêu cầu bổ sung những thông tin đang được thiết lập bắt buộc trước khi lưu. | 112 |
| 42 | Khách lẻ không chịu ảnh hưởng bởi thiết lập thông tin bắt buộc của hồ sơ khách hàng. | 113 |
| 43 | Thông tin người nhận hàng trên vận đơn vẫn tuân theo quy tắc giao hàng riêng. | 114 |
| 44 | Không áp dụng thiết lập này cho nhà cung cấp, nhân viên hoặc người nộp/nhận trong Sổ quỹ thuộc loại Khác. | 115 |

### Cảnh báo công nợ khách hàng (45–54)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 45 | Giữ chức năng cảnh báo công nợ khách hàng trong phạm vi thiết kế. | 120 |
| 46 | Mặc định tắt chức năng này. | 121 |
| 47 | Dự kiến hỗ trợ cảnh báo khi công nợ vượt hạn mức. | 122 |
| 48 | Dự kiến hỗ trợ cảnh báo khi công nợ quá hạn thanh toán. | 123 |
| 49 | Sử dụng dữ liệu công nợ từ module Khách hàng, không tạo hệ thống công nợ riêng. | 124 |
| 50 | Cảnh báo không tự động thay đổi công nợ hoặc tạo phiếu thu. | 125 |
| 51 | Đề xuất chỉ cảnh báo, không tự động chặn giao dịch bán hàng. | 126 |
| 52 | Không coi số dư âm do khách hàng trả thừa tiền là khoản nợ vượt hạn mức. | 127 |
| 53 | Chi tiết hạn mức, thời hạn thanh toán và phạm vi áp dụng để Pending. | 128 |
| 54 | Giao diện sau khi bật cảnh báo và logic xử lý cụ thể để Pending cho đến khi hoàn thành đặc tả. | 129 |

### Lưu thiết lập, bảo mật và tích hợp (55–66)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 55 | Thiết lập có phạm vi toàn cửa hàng, không phân theo tài khoản. | 133 |
| 56 | Các công tắc đã được triển khai lưu ngay sau khi thay đổi thành công. | 134 |
| 57 | Hiển thị thông báo khi lưu thiết lập thành công hoặc thất bại. | 135 |
| 58 | Nếu lưu thất bại, khôi phục trạng thái công tắc trước đó. | 136 |
| 59 | Thiết lập được lưu tại máy chủ, không chỉ lưu trong trình duyệt. | 137 |
| 60 | Thiết lập thông tin bắt buộc được kiểm tra tại cả Frontend và Backend. | 138 |
| 61 | Backend kiểm tra quyền chủ shop khi cập nhật thiết lập. | 139 |
| 62 | Nhân viên không thể thay đổi thiết lập bằng cách gọi API trực tiếp. | 140 |
| 63 | Ghi lịch sử thao tác gồm người thay đổi, thời gian, giá trị cũ và giá trị mới. | 141 |
| 64 | Không làm thay đổi dữ liệu lịch sử bán hàng, trả hàng và thanh toán khi cập nhật thiết lập. | 142 |
| 65 | Không làm thay đổi tồn kho, giá vốn, doanh thu hoặc số dư quỹ. | 143 |
| 66 | Các chức năng Pending không được bật để sử dụng thực tế khi chưa hoàn thiện. | 144 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| P01 | Giao diện sau khi bật cảnh báo công nợ | Pending | 148 |
| P02 | Form thiết lập hạn mức công nợ | Pending | 149 |
| P03 | Thiết lập thời hạn công nợ | Pending | 150 |
| P04 | Cảnh báo công nợ tại màn hình bán hàng | Pending | 151 |
| P05 | Hành vi của KiotViet khi thay đổi trường thông tin bắt buộc | Pending | 152 |

## 3. Phạm vi áp dụng và tích hợp

- Câu 07–14: bỏ nhóm khách hàng/loyalty/khuyến mại tự động/voucher/coupon trong **web quản lý cửa hàng**; giữ bảng giá Ưu đãi và giảm giá hóa đơn. Không suy ra thay đổi storefront.
- Câu 15–44: validation tập trung; chỉ tên bắt buộc mặc định; khách cũ vẫn dùng được, sửa hồ sơ phải bổ sung; Khách lẻ ngoại lệ.
- Câu 45–54: cảnh báo công nợ giữ trong phạm vi thiết kế, mặc định tắt; logic chi tiết Pending.
- [SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md); [đối chiếu v1.4](../../../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md); [Dependency Register](../../../07-management/dependency-register.md). Phân biệt chủ shop/Admin bổ sung vẫn là phụ thuộc quyền; không tự mở rộng quyền.
- Không tự đóng Pending hoặc coi AC/TC đã chạy. Nguồn TXT lưu đầy đủ cả phạm vi, phân tích ảnh, nội dung đề xuất và phần lịch sử.
