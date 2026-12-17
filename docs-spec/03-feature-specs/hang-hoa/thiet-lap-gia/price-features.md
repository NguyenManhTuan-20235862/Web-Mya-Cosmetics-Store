# Feature index — Thiết lập giá v1.0

Nguồn chuẩn: [SCR-PRICE-001](../../../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md), mục 3, 5–6 và 12–14. Functional Baseline giới hạn.

| ID | Chức năng | Hành vi baseline / giới hạn |
|---|---|---|
| FT-PRICE-001 | Danh sách giá | Một dòng cho SKU × đơn vị bán; Bảng giá chung là nguồn bán mặc định, không xóa. Loading, empty, error và phân trang 20 mặc định, tùy chọn 10/20/50/100. |
| FT-PRICE-002 | Tìm kiếm/lọc nhóm | Dùng quy tắc tìm kiếm Product; nhóm hàng nhiều chọn, gồm nhóm con. Hợp đồng Product đã đối chiếu ở mức nghiệp vụ; schema/API vẫn Pending. |
| FT-PRICE-003 | Lọc tồn và so sánh | Tồn theo Product; năm toán tử `<`, `<=`, `=`, `>`, `>=` với giá vốn hoặc giá nhập cuối. |
| FT-PRICE-004 | Chọn bảng giá | Chọn nhiều; mỗi bảng có cột riêng. Bỏ chọn hết: trở về Bảng giá chung (D47). |
| FT-PRICE-005 | Cấu hình cột | Lưu theo tài khoản; Tồn kho mặc định tắt theo ảnh 11. Bỏ bánh răng/dấu hỏi nếu không có chức năng. |
| FT-PRICE-006 | Sửa giá | Input ở ô của SKU đã thuộc bảng; lưu khi Enter hoặc blur nếu hợp lệ (D12). Hành vi Esc, lỗi kết nối, xung đột vẫn Pending. |
| FT-PRICE-007 | Công thức giá | Popup có bốn nguồn ở ảnh 15; tăng/giảm VND hoặc %, làm tròn đồng gần nhất; preview và áp dụng một hoặc tất cả. |
| FT-PRICE-008 | Tạo bảng giá | Tên bắt buộc/duy nhất, lịch ngày giờ, trạng thái, công thức tùy chọn; nguồn ở ảnh 16 là danh sách ví dụ tại ảnh, không hardcode tên ƯU ĐÃI. |
| FT-PRICE-009 | Membership | Dấu + cho SKU chưa thuộc bảng; popup chọn một SKU hoặc tất cả còn lại. D41–42: thêm một hoặc tất cả dòng phù hợp bộ lọc chưa có trong bảng; giá từ công thức bảng nếu có, nếu không dùng giá chung. |
| FT-PRICE-010 | Phạm vi/thu ngân | Người tạo: tất cả hoặc cụ thể; bỏ chi nhánh và nhóm khách (CUS-D02–04). Thu ngân chọn một bảng hợp lệ, mặc định Bảng giá chung. |
| FT-PRICE-011 | Quyền và audit | Tách quyền xem/sửa/tạo/bulk; ghi giá cũ/mới, người, thời gian. Mã quyền chờ RBAC. |

Các mã v0.2 do tài liệu nguồn đã dùng; v0.1 là draft được thay thế, không tham chiếu mã v0.1 theo nghĩa v0.2. Xem crosswalk tại [báo cáo tích hợp](../../../07-management/reviews/price-draft-integration-review.md).
