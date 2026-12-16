# SCR-SETTINGS-PURCHASE-001 — Thiết lập Mua hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**MOD-SETTINGS · Functional Baseline v1.0 giới hạn · Hợp nhất 06/12/2026**

Chủ dự án xác nhận trong lượt gửi 3 file: “bắt đầu với 3 mục đầu này đã , lưu ý là tôi đều đã đồng ý với đề xuất và để pending những ảnh và chức năng còn thiếu.” **35/35 quyết định CONFIRMED; 7 mã Pending gốc; 2 ảnh được nêu trong nguồn.** Mã được giữ từ bản nguồn. Chưa triển khai, chưa UAT, không bật nghiệp vụ Pending.

Nguồn nguyên bản: [Phân tích Thiết lập – Mua hàng.txt](../../../01-reference-analysis/thiet-lap/recovered-v1.6/mua-hang-source.txt) (SHA-256 `d73024363094285f0bb021f46860bb45ed945eeb940ae210ca1f07a1016d0d43`). Nội dung v0.1 trong nguồn là lịch sử trước xác nhận. Bản tham chiếu cũ: [v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/mua-hang.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Phạm vi và giao diện chung (01–10)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Giữ mục Mua hàng trong sidebar Thiết lập. | 42 |
| 02 | Chỉ chủ shop/Admin có quyền truy cập thiết lập. | 43 |
| 03 | Nút cài đặt tại Nhà cung cấp, Nhập hàng và Trả hàng nhập điều hướng đến Thiết lập Mua hàng. | 44 |
| 04 | Tái sử dụng giao diện, sidebar và thanh tìm kiếm thiết lập chung. | 45 |
| 05 | Loại bỏ quản lý nhà cung cấp theo chi nhánh. | 46 |
| 06 | Quản lý danh sách và công nợ NCC tập trung toàn cửa hàng. | 47 |
| 07 | Không triển khai chức năng Đặt hàng nhập. | 48 |
| 08 | Không triển khai chức năng Mua dịch vụ. | 49 |
| 09 | Không thêm menu nghiệp vụ mới vào module Mua hàng. | 50 |
| 10 | Loại bỏ đường dẫn hướng dẫn, quảng cáo và dịch vụ riêng của KiotViet. | 51 |

### Quản lý chi phí nhập hàng (11–20)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 11 | Giữ Quản lý chi phí nhập hàng ở trạng thái Pending. | 58 |
| 12 | Chưa cho phép bật chức năng khi chưa hoàn thiện nghiệp vụ. | 59 |
| 13 | Chưa tạo danh mục loại chi phí nhập hàng riêng. | 60 |
| 14 | Chưa bổ sung trường chi phí nhập hàng vào phiếu nhập. | 61 |
| 15 | Chưa tự động phân bổ chi phí vào giá vốn SKU. | 62 |
| 16 | Chưa tự động cộng chi phí phát sinh vào công nợ NCC. | 63 |
| 17 | Chưa tự động tạo phiếu chi từ thiết lập này. | 64 |
| 18 | Chi phí phát sinh thực tế vẫn có thể ghi nhận qua Sổ quỹ theo nghiệp vụ đã chốt. | 65 |
| 19 | Không ghi nhận trùng chi phí giữa Sổ quỹ và giá vốn khi tích hợp sau này. | 66 |
| 20 | Khi triển khai chức năng này, phải xác nhận lại phương pháp phân bổ và xử lý trả hàng nhập. | 67 |

### Bảo toàn nghiệp vụ hiện tại (21–28)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 21 | Giữ nguyên phương pháp giá vốn bình quân gia quyền di động. | 71 |
| 22 | Không thay đổi công thức tính giá nhập cuối. | 72 |
| 23 | Không thay đổi quy tắc tính giá vốn khi trả hàng nhập. | 73 |
| 24 | Không thay đổi tồn kho khi truy cập hoặc chỉnh sửa thiết lập. | 74 |
| 25 | Không cho phép trả hàng nhập vượt tồn kho. | 75 |
| 26 | Không tính lại giá vốn hoặc sửa chứng từ lịch sử từ trang thiết lập. | 76 |
| 27 | Chi tiền nhập hàng chỉ ghi nhận số tiền thực tế đã trả. | 77 |
| 28 | NCC hoàn tiền mới phát sinh phiếu thu tương ứng; cấn trừ công nợ không sinh dòng tiền. | 78 |

### Phân quyền và an toàn dữ liệu (29–35)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 29 | Nhân viên không có quyền thay đổi thiết lập Mua hàng. | 82 |
| 30 | Kiểm tra quyền ở cả frontend và backend. | 83 |
| 31 | Các thiết lập được triển khai sau này phải ghi lịch sử thao tác, người sửa, thời gian, giá trị cũ và mới. | 84 |
| 32 | Chức năng ngoài phạm vi không xuất hiện trong kết quả tìm kiếm thiết lập. | 85 |
| 33 | Không sử dụng dữ liệu giả để mô phỏng chức năng Pending. | 86 |
| 34 | Dữ liệu và cấu hình phải sử dụng chung với module nghiệp vụ, không tạo nguồn dữ liệu trùng lặp. | 87 |
| 35 | Việc mở trang hoặc xem thiết lập không phát sinh giao dịch tài chính hay biến động kho. | 88 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| P01 | Giao diện sau khi bật quản lý chi phí nhập hàng | Pending | 92 |
| P02 | Danh sách loại chi phí nhập hàng | Pending | 93 |
| P03 | Form tạo và chỉnh sửa loại chi phí | Pending | 94 |
| P04 | Giao diện phiếu nhập hàng có chi phí phát sinh | Pending | 95 |
| P05 | Phương pháp phân bổ chi phí vào giá vốn | Pending | 96 |
| P06 | Xử lý chi phí khi trả hàng nhập | Pending | 97 |
| P07 | Liên kết chi phí với Sổ quỹ, công nợ và báo cáo | Pending | 98 |

## 3. Phạm vi áp dụng và tích hợp

- Giữ đúng 3 menu Mua hàng; chi phí nhập hàng chưa bật (câu 11–20); không tự phân bổ giá vốn, công nợ hoặc sinh phiếu chi.
- WAC, giá nhập cuối, trả hàng nhập và tiền thực nhận/chi theo câu 21–28; G01/G03/G05/G08 giữ nguyên.
- [SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md); [đối chiếu v1.4](../../../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md); [Dependency Register](../../../07-management/dependency-register.md). Phân biệt chủ shop/Admin bổ sung vẫn là phụ thuộc quyền; không tự mở rộng quyền.
- Không tự đóng Pending hoặc coi AC/TC đã chạy. Nguồn TXT lưu đầy đủ cả phạm vi, phân tích ảnh, nội dung đề xuất và phần lịch sử.
