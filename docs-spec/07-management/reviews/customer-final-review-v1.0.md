# Final Review — Khách hàng v1.0 giới hạn

20 ảnh; 132 đề xuất được phản hồi đồng ý, **D112–114 bị thay thế** theo yêu cầu cuối. D02–04 chốt bỏ toàn bộ nhóm khách. Quy tắc công nợ D81–102 được xác nhận lại. Không Chiết khấu thanh toán và Tạo QR tại Khách hàng. Không xóa nhóm NCC hay chiết khấu hàng hóa, không tự bỏ QR hóa đơn hoặc dữ liệu lịch sử. 12 nhóm tính năng; 50 cặp AC/TC đặc tả chưa chạy.

| Phạm vi | Trạng thái |
|---|---|
| Danh sách, tìm kiếm, lọc, 22 cột, 6 mặc định | Baseline |
| Tạo/sửa, địa chỉ, 4 tab, lịch sử | Baseline giới hạn |
| Công nợ signed, FIFO, phân bổ, adjustment target | Nguyên tắc đã chốt; integration Pending |
| Nhóm khách / Chiết khấu thanh toán / QR khách | Excluded |
| Import, xóa, mẫu in, quyền, dữ liệu tài chính | Chi tiết Pending |

## Rà soát liên module
- Thiết lập giá: D31 và phần nhóm trong D33 superseded; hiệu lực/trạng thái/người tạo giữ, không áp nhóm. Snapshot lịch sử không đổi.
- Hóa đơn, Đặt hàng, Bán hàng: chung Customer ID, form thêm nhanh không nhóm, khách ngừng không tạo mới; khách lẻ không công nợ không định danh.
- Dashboard: Top 10 khách và nhóm tổng hợp Khách lẻ giữ; tổng bán hồ sơ khác doanh thu thực thu.
- Vận đơn: snapshot địa chỉ; không cập nhật lại lịch sử. Đặt hàng không đổi kho, xuất giao khi Đã lấy hàng.
- Trả hàng: ưu tiên hóa đơn gốc, không cấn tự động khác; RET-002 vẫn Draft v0.2. COD/cọc/hàng đổi và Sổ quỹ còn dependency.

## Pending không được bật như chức năng đã hoàn thành
Mẫu XLSX/import/export, xóa và kích hoạt lại UI, địa chỉ sửa/mặc định UI, danh mục địa chỉ/validation, thông tin xuất hóa đơn/tra MST, thanh toán nợ dương UI chưa quan sát, thu vượt nợ/cấn credit, khoản điều chỉnh chưa phân bổ, thời gian ghi sổ, mẫu in, hủy/đảo chứng từ, COD custody, hoàn tiền/hàng đổi, quyền/retention/audit/API/concurrency. Điều chỉnh không tự đổi nợ chi tiết hoặc tiền thực thu. Quy tắc mới là thiết kế Mya đã được duyệt chứ không chứng minh KiotViet thực hiện giống vậy.

Nguồn [đặc tả](../../02-screen-specs/khach-hang/SCR-CUS-001.md), [132 quyết định](../decisions/customer-decisions-v1.0.md), [AC/TC](../../06-testing/khach-hang/customer-ac-tc.md), [dependency](../dependency-register.md). Chưa production-ready, chưa sửa app, chưa chạy test. Tiếp theo đề xuất Nhân viên/RBAC hoặc Sổ quỹ (ưu tiên Sổ quỹ nếu muốn giải quyết tài chính còn mở).
