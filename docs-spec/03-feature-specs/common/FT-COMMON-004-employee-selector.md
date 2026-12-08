# FT-COMMON-004 — Nguồn và dropdown nhân viên dùng chung

Canonical: [BR-EMP](../../04-business-rules/employee-rules.md) BR-EMP-011–014; EMP-D33–40,56–60. Một Employee ID bất biến, tên + mã hiển thị; accountless active vẫn được gán nghiệp vụ, không được làm actor. Creator lấy từ principal xác thực, không cho client chọn. Snapshot tên tại thời điểm tạo/gán; báo cáo/lọc theo ID.

| Ngữ cảnh | Áp dụng |
|---|---|
| Dashboard | Actor hoạt động, drilldown hồ sơ theo quyền |
| Hàng hóa, Kiểm kho | Người tạo/cập nhật/cân bằng; actor thực tế, lọc lịch sử |
| Thiết lập giá | Người tạo giao dịch áp dụng bảng giá; actor sửa giá; không mở phạm vi nhóm khách |
| Nhà cung cấp | Người tạo, người thanh toán theo nghiệp vụ |
| Nhập hàng, Trả hàng nhập | Người tạo, người nhập/trả, chọn theo quyền |
| Đặt hàng | Người tạo, người nhận đặt |
| Hóa đơn | Người tạo, người bán |
| Trả hàng bán | Người tạo, người nhận trả |
| Vận đơn, Quản lý giao hàng | Người tạo, người giao, actor lịch sử trạng thái |
| Khách hàng | Người tạo, người thu công nợ |
| Sổ quỹ, Báo cáo (chưa đặc tả) | Người tạo, người thu/chi, lọc nhân viên; hợp đồng chi tiết Pending |

Giao dịch mới chỉ chọn active. Bộ lọc lịch sử có cả inactive; multi-select theo màn hình. Giao dịch cũ giữ assignee, không tự chuyển người hoặc viết lại snapshot. Search theo mã/tên hiện hành và ID; đề xuất lookup lịch sử theo snapshot cũ nếu cần. Mở hồ sơ chỉ theo quyền Admin/được phép xem dữ liệu cần thiết; dữ liệu dropdown cho Staff có quyền nghiệp vụ chỉ trả ID/mã/tên/trạng thái cần dùng, không mở quyền xem hồ sơ. Không mở chức năng chọn người ở các trường đã EXCLUDED; quyền/phạm vi cụ thể theo module. Migration ID và actor hệ thống Pending.
