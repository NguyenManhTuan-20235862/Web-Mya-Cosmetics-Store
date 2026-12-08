# Thiết lập Hàng hóa — Pending

| Mã | Nội dung | Trạng thái |
|---|---|---|
| SGO-P01 | Danh sách đơn vị tính khi đã có dữ liệu | Pending |
| SGO-P02 | Danh sách thuộc tính khi đã có dữ liệu | Pending |
| SGO-P03 | Popup sửa thuộc tính | Pending |
| SGO-P04 | Popup xác nhận xóa nhóm hàng | Pending |
| SGO-P05 | Đổi thứ tự hiển thị nhóm hàng cấp con | Pending |
| SGO-P06 | Danh sách thương hiệu khi đã có dữ liệu | Pending |
| SGO-P07 | Popup sửa, xóa thương hiệu | Pending |
| SGO-P08 | Danh sách vị trí khi đã có dữ liệu | Pending |
| SGO-P09 | Popup sửa, xóa vị trí | Pending |
| SGO-P10 | Thiết lập chi tiết quản lý lô, hạn sử dụng | Pending |

## 5. Phụ thuộc và giới hạn

- SGO-DEP-01: Product / danh mục, ID, quy ước đếm và quan hệ lịch sử, API dùng chung; hợp đồng kỹ thuật Pending.
- SGO-DEP-02: Inventory / Purchase / Returns / Invoice / Stocktake; SFB-01 và phương pháp WAC đã chốt, G01 và các gate giá vốn/tồn âm/đồng thời vẫn Pending.
- SGO-DEP-03: RBAC / Audit; mã quyền, endpoint, định danh actor, đồng bộ cache, giao dịch và test phân quyền còn Pending; không cho staff tự cấp quyền.
- SGO-DEP-04: Thiết lập Đơn hàng, chính sách sửa thời gian và đường dẫn đích; chờ màn tương ứng, không bật cấu hình tạm.
- SGO-DEP-05: Lô/HSD xuyên Nhập, Trả nhập, Hóa đơn, Trả bán, Kiểm kho, Báo cáo, Thẻ kho; Pending, không kích hoạt.
- SGO-DEP-06: Bảng giá, bộ lọc, báo cáo và tìm kiếm; thứ tự nhóm dùng chung; chi tiết gắn danh mục lịch sử và cập nhật cache chưa chốt.
- SGO-DEP-07: 10 hạng mục ảnh P01–P10, không yêu cầu thử thao tác xóa trên dữ liệu thật. Hình thức populated list/confirm chưa quan sát; yêu cầu chức năng đã được chốt, không đồng nghĩa mẫu UI thật đã xác minh.

Không thay đổi mã nguồn hay dữ liệu thật. Không thay trạng thái các module trước, RET-002 hay gate hệ thống. Các tài liệu hệ thống cũ là snapshot thời điểm chốt; bổ sung màn mới không viết lại số liệu lịch sử.
