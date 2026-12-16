# SCR-SET-ORDER-001 — Thiết lập Đơn hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**MOD-SETTINGS · Functional Baseline v1.0 giới hạn · Hợp nhất 06/12/2026**

Chủ dự án xác nhận trong lượt gửi 3 file: “bắt đầu với 3 mục đầu này đã , lưu ý là tôi đều đã đồng ý với đề xuất và để pending những ảnh và chức năng còn thiếu.” **85/85 quyết định CONFIRMED; 9 mã Pending gốc; 7 ảnh được nêu trong nguồn.** Mã được giữ từ bản nguồn. Chưa triển khai, chưa UAT, không bật nghiệp vụ Pending.

Nguồn nguyên bản: [Phân tích Thiết lập – Đơn hàng v0.1.txt](../../../01-reference-analysis/thiet-lap/recovered-v1.6/don-hang-source.txt) (SHA-256 `bee5bf97f42de2f02b20e30e60d02f06dadc3a67ff71fdd4cfddeca2e294a421`). Nội dung v0.1 trong nguồn là lịch sử trước xác nhận. Bản tham chiếu cũ: [v1.2 — lịch sử](../../../01-reference-analysis/thiet-lap/recovered-v1.2/don-hang.md).

## 1. Quyết định đã xác nhận — nguyên văn

### Thiết lập chung (01–08)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 01 | Tạm đặt mã màn hình SCR-SET-ORDER-001. | 35 |
| 02 | Chỉ chủ shop/Admin được truy cập và thay đổi thiết lập. | 36 |
| 03 | Nút cài đặt tại các trang thuộc module Đơn hàng điều hướng đến trang thiết lập này. | 37 |
| 04 | Sử dụng chung bố cục với Thiết lập Hàng hóa và Mua hàng. | 38 |
| 05 | Giữ thanh tìm kiếm thiết lập. | 39 |
| 06 | Sidebar bên phải chỉ hiển thị hai mục: Quản lý đơn hàng và Mã giao dịch. | 40 |
| 07 | Các thay đổi thiết lập phải được lưu vào cơ sở dữ liệu, có hiệu lực trên toàn hệ thống. | 41 |
| 08 | Ghi lịch sử thao tác gồm người thay đổi, thời gian, giá trị cũ và giá trị mới. | 42 |

### Đặt hàng và tồn kho (09–18)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 09 | Chức năng Đặt hàng luôn được bật. | 44 |
| 10 | Không cần công tắc tắt chức năng Đặt hàng. | 45 |
| 11 | Luôn cho phép đặt hàng khi hết tồn kho. | 46 |
| 12 | Được phép đặt số lượng lớn hơn tồn kho hiện tại. | 47 |
| 13 | Phiếu đặt hàng không giữ hàng, không trừ tồn kho và không làm thay đổi giá vốn. | 48 |
| 14 | Hàng hóa đã được đặt trước vẫn được bán cho khách hàng khác nếu đủ tồn thực tế. | 49 |
| 15 | Loại bỏ chức năng chuyển đơn đặt hàng sang chi nhánh khác. | 50 |
| 16 | Không cho phép hóa đơn bán hàng hoặc các nghiệp vụ xuất kho làm tồn kho âm. | 51 |
| 17 | Khi xử lý đơn đặt hàng để tạo hóa đơn, hệ thống phải kiểm tra lại tồn kho thực tế. | 52 |
| 18 | Kiểm tra tồn kho tại backend ngay trước khi hoàn tất giao dịch, tránh trường hợp hai nhân viên bán đồng thời cùng một sản phẩm vượt tồn. | 53 |

### Xác nhận và hoàn thành giao dịch (19–27)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 19 | Giữ công tắc Hiển thị xác nhận trước khi hoàn thành đơn hàng. | 55 |
| 20 | Đề xuất mặc định bật công tắc này. | 56 |
| 21 | Áp dụng cho cả Bán nhanh, Bán thường và Bán giao hàng. | 57 |
| 22 | Popup xác nhận hiển thị tổng tiền, giảm giá, khách cần trả, tiền đã thanh toán và số tiền còn thiếu nếu có. | 58 |
| 23 | Nhấn Bỏ qua sẽ quay lại màn hình bán hàng, không mất dữ liệu đang nhập. | 59 |
| 24 | Chỉ hoàn tất giao dịch khi người dùng xác nhận và dữ liệu hợp lệ. | 60 |
| 25 | Chống nhấn nút Thanh toán nhiều lần gây tạo trùng hóa đơn. | 61 |
| 26 | Bỏ chức năng tự động hoàn thành đơn hàng khi quét QR thành công; giữ nghiệp vụ xác nhận thanh toán và COD thủ công. | 62 |
| 27 | Chức năng in báo giá trước khi hoàn tất giao dịch để Pending; không ảnh hưởng chức năng in hóa đơn hiện có. | 63 |

### Giới hạn thời gian trả hàng (28–37)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 28 | Giữ công tắc Giới hạn thời gian trả hàng. | 65 |
| 29 | Mặc định tắt. | 66 |
| 30 | Khi bật, cho phép chủ shop nhập số ngày được phép trả hàng. | 67 |
| 31 | Số ngày phải là số nguyên dương. | 68 |
| 32 | Thời hạn tính từ thời điểm hoàn thành hóa đơn gốc đến thời điểm thực hiện trả hàng. | 69 |
| 33 | Áp dụng cho nghiệp vụ Trả hàng theo hóa đơn. | 70 |
| 34 | Kiểm tra thời hạn tại thời điểm xác nhận trả hàng. | 71 |
| 35 | Khi quá hạn, hiển thị thông báo và không cho hoàn tất phiếu trả. | 72 |
| 36 | Không tự động hủy hoặc sửa các phiếu trả hàng đã hoàn thành khi thay đổi thiết lập. | 73 |
| 37 | Trả nhanh và ngoại lệ trả hàng quá hạn để Pending. | 74 |

### Không cho phép thay đổi thời gian giao dịch (38–49)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 38 | Giữ công tắc tổng Không cho phép thay đổi thời gian giao dịch. | 104 |
| 39 | Mặc định bật. | 105 |
| 40 | Chỉ giữ 7 loại giao dịch như giao diện đề xuất trên. | 106 |
| 41 | Mặc định khóa thời gian Đặt hàng, Hóa đơn và Trả hàng. | 107 |
| 42 | Nhập hàng, Trả hàng nhập, Kiểm kho và Sổ quỹ mặc định không chọn khóa; việc sửa thời gian vẫn tuân thủ quy tắc riêng của từng module. | 108 |
| 43 | Bỏ Đặt hàng nhập, Chuyển hàng, Xuất hủy, Sản xuất, Xuất dùng nội bộ và Mua dịch vụ khỏi danh sách. | 109 |
| 44 | Khi một loại giao dịch bị khóa, trường thời gian giao dịch tương ứng không được chỉnh sửa thủ công. | 110 |
| 45 | Khi không bị khóa, chỉ người có quyền phù hợp mới được chỉnh sửa tại những trạng thái được phép. | 111 |
| 46 | Tắt công tắc tổng không đồng nghĩa với việc được sửa mọi chứng từ đã hoàn thành. | 112 |
| 47 | Không cho phép sửa thời gian tạo bản ghi gốc; phân biệt thời gian tạo và thời gian nghiệp vụ. | 113 |
| 48 | Không cho phép thay đổi thời gian giao dịch nếu vi phạm quy tắc khóa sổ hoặc tính toàn vẹn dữ liệu. | 114 |
| 49 | Thiết lập không tự động thay đổi ngày giờ của các giao dịch trong quá khứ. | 115 |

### Quản lý thu khác (50–64)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 50 | Giữ mục Quản lý thu khác. | 118 |
| 51 | Mặc định tắt chức năng tạo loại thu khác. | 119 |
| 52 | Khi bật lần đầu, hiển thị popup lưu ý như ảnh 3. | 120 |
| 53 | Giữ danh sách loại thu khác dùng chung toàn cửa hàng. | 121 |
| 54 | Mã loại thu tự động sinh hoặc nhập thủ công nếu hợp lệ và không trùng. | 122 |
| 55 | Tên loại thu là trường bắt buộc. | 123 |
| 56 | Cho phép thiết lập giá trị theo VND. | 124 |
| 57 | Cho phép thiết lập giá trị theo phần trăm; cơ sở tính phần trăm để Pending. | 125 |
| 58 | Giữ tùy chọn Tự động áp dụng khi bán hàng. | 126 |
| 59 | Giữ tùy chọn Hoàn lại khi trả hàng; mặc định không chọn. | 127 |
| 60 | Loại bỏ tab Phạm vi áp dụng vì chỉ có một chi nhánh. | 128 |
| 61 | Khoản thu hộ bên thứ ba không tính vào doanh thu bán hàng. | 129 |
| 62 | Phân biệt khoản thu hộ, tiền hàng COD và chi phí vận chuyển thực tế. | 130 |
| 63 | Khoản tiền đã thực thu chỉ ghi nhận một lần trong Sổ quỹ, tránh ghi nhận trùng khi đối chiếu với hóa đơn và vận đơn. | 131 |
| 64 | Các quy tắc tự động áp dụng, hoàn trả một phần, sửa/xóa loại thu và ảnh hưởng đến hóa đơn cũ để Pending trước khi kích hoạt đầy đủ. | 132 |

### Quy tắc sinh mã giao dịch (65–78)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 65 | Mặc định sử dụng mã tăng dần theo thứ tự tạo giao dịch. | 140 |
| 66 | Hóa đơn, Đặt hàng và Trả hàng có bộ đếm riêng. | 141 |
| 67 | Giữ nguyên tiền tố mã giao dịch đã thống nhất tại từng module. | 142 |
| 68 | Hóa đơn sử dụng dạng HD000001. | 143 |
| 69 | Đặt hàng sử dụng dạng DH000001. | 144 |
| 70 | Trả hàng sử dụng dạng TH000001. | 145 |
| 71 | Mã tự động tăng khi chứng từ mới được lưu thành công. | 146 |
| 72 | Không tái sử dụng mã của chứng từ đã hủy. | 147 |
| 73 | Không tự động đặt lại bộ đếm khi sang tháng hoặc năm mới. | 148 |
| 74 | Không giới hạn hệ thống ở đúng 6 chữ số khi bộ đếm vượt ngưỡng. | 149 |
| 75 | Đảm bảo không trùng mã khi nhiều nhân viên tạo giao dịch đồng thời. | 150 |
| 76 | Không thay đổi mã lịch sử khi cập nhật thiết lập. | 151 |
| 77 | Không thay đổi các quy tắc sinh mã của Nhập hàng, Trả hàng nhập, Kiểm kho và Sổ quỹ đã chốt riêng. | 152 |
| 78 | Nếu chỉ hỗ trợ một phương thức sinh mã, trang thiết lập hiển thị quy tắc hiện hành ở chế độ chỉ đọc, không cần nút Chỉnh sửa. | 153 |

### Loại bỏ và đồng bộ liên module (79–85)

| Câu | Nội dung nguồn (CONFIRMED) | Dòng TXT |
|---:|---|---:|
| 79 | Loại bỏ toàn bộ thiết lập hóa đơn điện tử. | 155 |
| 80 | Loại bỏ Thiết lập kết ca làm việc. | 156 |
| 81 | Không bổ sung chấm công, bàn giao ca hoặc tính lương nhân viên. | 157 |
| 82 | Không bổ sung kết nối đối tác giao hàng. | 158 |
| 83 | Không bổ sung lại chức năng Kênh bán. | 159 |
| 84 | Các thiết lập liên quan đến tồn kho và thời gian giao dịch tại trang Thiết lập Hàng hóa phải dẫn đến cùng một nguồn cấu hình. | 160 |
| 85 | Thay đổi thiết lập không được tự ý tính lại tồn kho, giá vốn, doanh thu, công nợ hoặc số dư quỹ trong quá khứ. | 161 |

## 2. Pending gốc — giữ nguyên

| Mã | Nội dung nguồn | Trạng thái | Dòng TXT |
|---|---|---|---:|
| P01 | Giao diện khi bật giới hạn thời gian trả hàng | Pending | 165 |
| P02 | Popup xác nhận hoàn thành đơn hàng thực tế | Pending | 166 |
| P03 | Giao diện và nghiệp vụ in báo giá | Pending | 167 |
| P04 | Danh sách loại thu khác khi đã có dữ liệu | Pending | 168 |
| P05 | Form chỉnh sửa và xóa loại thu khác | Pending | 169 |
| P06 | Tooltip giá trị thu khác và cơ sở tính phần trăm | Pending | 170 |
| P07 | Áp dụng đồng thời nhiều loại thu khác | Pending | 171 |
| P08 | Hoàn lại khoản thu khác khi trả hàng một phần | Pending | 172 |
| P09 | Luồng ngoại lệ trả hàng quá hạn | Pending | 173 |

## 3. Phạm vi áp dụng và tích hợp

- Câu 09–18 nhất quán SFB-01: đặt hàng không giữ/trừ tồn, bán/xuất không làm âm tồn.
- Câu 38–49 cấu hình thời gian tập trung; không vượt qua khóa sổ; mốc nghiệp vụ giao hàng theo SFB và nguồn DEL/SHIP.
- Câu 50–64: thu khác mặc định tắt; công thức % và tự động áp dụng/hoàn trả/sửa xóa Pending; không coi thu hộ là doanh thu.
- Câu 65–78: mã tăng dần, bộ đếm riêng, giữ tiền tố module; cơ chế đồng thời/idempotency cần technical design.
- [SFB v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md); [đối chiếu v1.4](../../../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md); [Dependency Register](../../../07-management/dependency-register.md). Phân biệt chủ shop/Admin bổ sung vẫn là phụ thuộc quyền; không tự mở rộng quyền.
- Không tự đóng Pending hoặc coi AC/TC đã chạy. Nguồn TXT lưu đầy đủ cả phạm vi, phân tích ảnh, nội dung đề xuất và phần lịch sử.
