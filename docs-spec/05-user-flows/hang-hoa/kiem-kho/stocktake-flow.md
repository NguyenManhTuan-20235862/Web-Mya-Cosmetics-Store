# Luồng và vòng đời kiểm kho

## Danh sách
1. Xác minh phiên và quyền xem.
2. Tải danh sách với lọc mặc định; chỉ nhận kết quả truy vấn mới nhất.
3. Đổi lọc/tìm: trang 1, xóa lựa chọn; chuyển trang giữ lựa chọn.
4. Mở hàng inline, thao tác theo quyền và ma trận trạng thái.
5. + Kiểm kho hoặc chỉnh sửa phiếu tạm hoặc sao chép → SCR-IC-002.
6. Quay lại danh sách: giữ lọc/tìm/trang hợp lệ, tải dữ liệu mới.
7. Xuất: xác định phạm vi, loại dữ liệu, định dạng và quyền; tải file; không đổi tồn.

## State machine
```mermaid
stateDiagram-v2
    [*] --> DRAFT: Lưu tạm
    [*] --> BALANCED: Hoàn thành trực tiếp hoặc điều chỉnh tự động
    DRAFT --> DRAFT: Chỉnh sửa
    DRAFT --> BALANCED: Cân bằng thành công
    DRAFT --> CANCELLED: Hủy
    BALANCED --> BALANCED: Chỉ sửa ghi chú
    note right of BALANCED
      Cấm hủy BALANCED trong baseline
      DEP-IC-004
    end note
```
Điều kiện theo SCR-IC-002 v1.0; sơ đồ chưa phải quy trình production đầy đủ.

## Sao chép
Mở phiếu → Sao chép SKU → đọc tồn hiện tại → cảnh báo SKU không hợp lệ → nhập lại thực tế → lưu tạm hoặc hoàn thành. Chưa lưu không tạo bản ghi. Không ảnh hưởng phiếu gốc.

## Điều chỉnh trực tiếp
Đủ quyền + tồn thay đổi → giao dịch nguyên tử gồm phiếu BALANCED và biến động → cập nhật Dashboard + ACT-010 một lần. Tồn không đổi → không tạo phiếu. Tồn đầu kỳ có chứng từ, loại pending.


## Lập phiếu / nhập XLSX

1. Mở từ danh sách, chỉnh DRAFT hoặc sao chép. Tìm SKU, lọc nhóm hoặc tạo hàng. Mới thêm null, chọn lại focus dòng cũ. Nhập XLSX: validate toàn file, báo lỗi nếu có, xác nhận ghi đè SKU đã có, rồi mới áp dụng bảng. Không đổi tồn.
2. Nhập số thực tế hợp lệ; cập nhật tab, tổng ròng và giá trị tạm tính nếu có giá vốn. Kiểm gần đây phản ánh dòng vừa đếm.
3. Lưu tạm nếu có SKU, cho phép null. Rời trang có sửa chưa lưu phải xác nhận.
4. Hoàn thành: cần kiểm hết; hiện hộp xác nhận. Nếu tồn đổi, yêu cầu kiểm lại trên phiên bản mới. Server kiểm quyền, phiên bản mọi SKU và định giá hợp lệ, ghi phiếu cùng biến động trong giao dịch nguyên tử; lỗi rollback, chống lặp.
5. Sau commit mới cập nhật SCR-IC-001/Dashboard và ACT-009 (thủ công); quay lại giữ lọc và trang. Nếu phiếu đã cân bằng bị sai, lập phiếu mới, không hủy.
