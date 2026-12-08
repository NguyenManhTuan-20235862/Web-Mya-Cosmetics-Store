# Feature specs — Báo cáo cuối ngày

| ID | Tên | Trace REPORT-D | Hành vi |
|---|---|---|---|
| FT-REPORT-001 | Phạm vi và điều hướng | 001–008 | Chỉ 7 menu; Cuối ngày hoạt động khi được cấp quyền, 6 mục còn lại chưa đặc tả. Không điều hướng đến hai mục loại bỏ. |
| FT-REPORT-002 | Chọn mối quan tâm | 024–025,040 | Ba mode; mặc định Bán hàng; đổi mode chỉ giữ điều kiện hợp lệ. |
| FT-REPORT-003 | Thời gian và cơ sở ngày | 026–031,047–049,069 | Ngày/giờ/khoảng tùy chỉnh, hai cơ sở ngày ở Sales, mặc định ngày thanh toán. |
| FT-REPORT-004 | Bộ lọc đối tượng và phương thức | 032–040 | Khách, người thực hiện, người tạo, tiền mặt/chuyển khoản, có/không giao; bộ lọc có scope; không nhóm khách. |
| FT-REPORT-005 | Báo cáo bán hàng | 041–057,059–060,062–064 | Hai trục thời gian và hai đại lượng khác nhau; dùng BR-REV, dữ liệu snapshot, không nhân tiền. |
| FT-REPORT-006 | Báo cáo hàng hóa | 056–058,064 | Số lượng bán/trả hợp lệ và ròng theo SKU, đơn vị tương thích. |
| FT-REPORT-007 | Báo cáo thu chi | 061–064 | Đọc ledger Sổ quỹ, không tự tính doanh thu; phân biệt lọc chứng từ và KPI. |
| FT-REPORT-008 | Quyền, trạng thái và audit | 068–075 | Kiểm tra backend từng scope/field/action; empty/error; audit xuất nhạy cảm. |
| FT-REPORT-009 | Kết quả và công cụ dùng chung | 009–023,065–067,076 | Dùng FT-COMMON-005, không lưu hồ sơ báo cáo, snapshot cùng kỳ và bộ lọc. |

[Viewer](../common/FT-COMMON-005-report-viewer.md) · [Màn hình](../../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md)
