# Final Review — Nhà cung cấp v1.0

**Kết luận:** Functional Baseline v1.0 giới hạn cho SCR-PUR-SUP-001/002; chưa sẵn sàng production. Không chốt toàn Mua hàng.

## Nguồn và hợp nhất

- ZIP Hàng hóa baseline v1.0: 54 file, CRC hợp lệ; ZIP NCC Draft dựng từ Price v0.2: 59 file, CRC hợp lệ. Hai MD NCC đọc trực tiếp. Chỉ dùng nội dung NCC của draft (hai spec và nhật ký D01–35); không ghi đè file Hàng hóa từ draft. 11 ảnh là nguồn mô tả đã ghi trước; không kiểm chứng thao tác KiotViet trong lượt này.
- D36/D37 thay hai quyết định trước về kỳ và lựa chọn. D38–62 đều xác nhận, gồm chủ động hoãn. Không coi các phần chưa có ảnh là hành vi website cũ đã xác minh.
- Giữ nguyên các ID SUP-R01–17, SUP-AC01–22/TC01–22, điều chỉnh nội dung lỗi thời; thêm SUP-R18–33 và SUP-AC23–42/TC23–42. FT-SUP-001–013 là mã mới đề xuất cho chỉ mục, không đụng mã hiện hữu. SUP-D01–62 là namespace quản lý, local D01–62 giữ nguyên.

## Đối chiếu liên module

| Nguồn | Kết quả | Điều kiện còn mở |
|---|---|---|
| Dashboard v1.0 | Công nợ phải trả/phiếu chi NCC không phải doanh thu bán hàng; không thay đổi định nghĩa doanh thu hoặc KPI SKU. | Activity/RBAC và nguồn tiền/báo cáo. |
| Kiểm kho v1.0 | Thao tác tài chính NCC không cập nhật tồn/giá vốn, không sửa snapshot kiểm kho. | Nhập/trả cập nhật Inventory theo chứng từ nguồn; không giải quyết tồn âm. |
| Product v1.0 | NCC là master data; không sửa SKU hay tồn, không đổi quy tắc đơn vị vật lý. | Liên kết NCC–SKU và modal dùng chung khi Nhập hàng. |
| Price v1.0 | Không đổi giá chung/giá phụ; bảo toàn D41–55 và Final Review Hàng hóa. | Giá nhập cuối do Nhập hàng cung cấp; giá vốn vẫn theo Inventory. |
| Common | Phân trang 20, giữ lựa chọn qua trang, cấu hình cột theo tài khoản, xuất Excel/CSV. | Quyền, mẫu và kỹ thuật; không đồng nhất kỳ mua với ngày tạo. |
| Sổ quỹ | D41/D46 yêu cầu chứng từ thanh toán và một phiếu chi liên kết, ghi nguyên tử. | Chưa có đặc tả Sổ quỹ, nguồn quỹ, reversal, idempotency. |

## Release gates

Đặc tả UI, scope, công thức logic, nhóm, import cơ sở và thanh toán/điều chỉnh/chiết khấu đã đủ baseline chức năng giới hạn. Chưa bật nghiệp vụ tài chính khi chưa có nguồn ledger, Sổ quỹ, quyền và transaction; chưa bật các nhánh ứng trước/hoàn tiền, giảm nợ vượt số dư hoặc hủy. Mẫu import/mapping/duplicate và mẫu công nợ chưa hoàn chỉnh; không nghiệm thu tích hợp. Xóa/ngừng/kích hoạt và icon không đủ thông tin giữ Pending. Không có mã nguồn trong ZIP; chưa build/chạy test, không sửa thư mục trên máy người dùng.

## Thống kê và kiểm tra

- 2 screen specs, 13 nhóm feature, 33 BR, 42 cặp AC/TC đặc tả; 13 dependency. Các ca có nhánh chưa xác định được đánh dấu blocked hoặc pending trong tài liệu, không phải test pass.
- Xem [Decision Log NCC](../decisions/supplier-decisions-dependencies.md), [Dependency Register](../dependency-register.md), [Final Review Hàng hóa](goods-final-review-v1.0.md).

- Kết quả hợp nhất: 54 file nguồn, 7 file chung cập nhật, 11 file mới, 0 file xóa; tổng 65 file. Tất cả file đặc tả màn hình cũ và Final Review Hàng hóa giữ nguyên byte. Kiểm tra 244 liên kết Markdown nội bộ theo đường dẫn: 0 thiếu file. Không kiểm tra tính đúng của URL ngoài hoặc anchor nội dung.
- ZIP đầu ra được kiểm tra CRC sau đóng gói; đây không phải kiểm thử ứng dụng.
