# Acceptance Criteria — SCR-IC-002

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Given / When / Then |
|---|---|
| AC-ICC-001 | Chọn SKU mới → một dòng, Thực tế trống, Chưa kiểm; chọn lại → focus dòng cũ. |
| AC-ICC-002 | Chọn nhóm → gợi ý chỉ gồm hàng thuộc nhóm; giá gợi ý là giá bán hiện tại. |
| AC-ICC-003 | Tạo SKU thành công → tự thêm dòng trống; lỗi tạo → không thêm. |
| AC-ICC-004 | Phiếu rỗng → không lưu tạm; có SKU chưa kiểm → lưu tạm được. |
| AC-ICC-005 | Thực tế 0 hợp lệ; âm/sai độ chính xác ĐVT bị chặn; null khác 0. |
| AC-ICC-006 | Còn Chưa kiểm → không hoàn thành; đã kiểm hết → hiển thị xác nhận trước cân bằng. |
| AC-ICC-007 | Tồn đổi → cảnh báo đúng SKU, yêu cầu kiểm lại trên phiên bản mới. |
| AC-ICC-008 | Đổi tồn giữa xác nhận và commit → rollback toàn bộ, không điều chỉnh một phần. |
| AC-ICC-009 | Gửi lại yêu cầu hoàn thành → không ghi biến động lần hai. |
| AC-ICC-010 | Lưu đầu → sinh mã, người và giờ từ hệ thống; không sửa được. |
| AC-ICC-011 | Có thay đổi chưa lưu rồi rời → hỏi xác nhận; ở lại → giữ dữ liệu. |
| AC-ICC-012 | Sao chép SKU ngừng kinh doanh còn tồn → dòng được giữ và có cảnh báo. |
| AC-ICC-013 | Kiểm gần đây phản ánh SKU vừa nhập số; nút panel thu gọn/mở rộng. |
| AC-ICC-014 | Sau commit, danh sách và Dashboard phản ánh biến động một lần; phiếu tạm không đổi tồn. |

Khách đặt, icon, mẫu XLSX thực tế, định giá tồn âm và quyền chi tiết còn dependency. Các tiêu chí mới bên dưới áp dụng cho contract đã chốt.


## Bổ sung vòng 2

| ID | Given / When / Then |
|---|---|
| AC-ICC-015 | Lệch tăng 16, giảm 5 → Tổng chênh lệch 11; từng dòng giữ dấu. |
| AC-ICC-016 | Giá vốn hợp lệ → giá trị lệch dòng = ΔQ × giá vốn; tổng có dấu, lưu snapshot khi cân bằng. |
| AC-ICC-017 | Thiếu giá vốn → chưa xác định, không lấy giá bán hay 0; chưa bật cân bằng production nếu thiếu định giá cần thiết. |
| AC-ICC-018 | XLSX đủ hai cột Mã SKU/Số lượng thực tế; null và 0 phân biệt, âm/sai ĐVT bị từ chối. |
| AC-ICC-019 | SKU trùng hoặc không tồn tại, thiếu cột hoặc dòng sai → báo lỗi chi tiết, không áp dụng bất kỳ dòng nào. |
| AC-ICC-020 | SKU đã có trong phiếu → xác nhận ghi đè trước khi áp dụng; từ chối không ghi đè. |
| AC-ICC-021 | Import thành công → cập nhật bảng, chưa ghi tồn/chưa tự lưu, kiểm phiên bản khi hoàn thành. |
| AC-ICC-022 | Hủy BALANCED bị cấm tại UI/API; không ảnh hưởng tồn. |
| AC-ICC-023 | Phiếu tạm giá trị tạm tính, lịch sử đã cân bằng không thay đổi theo giá vốn mới. |
