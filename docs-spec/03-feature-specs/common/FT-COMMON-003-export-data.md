# FT-COMMON-003 — Xuất dữ liệu

Baseline cho SCR-IC-001; mẫu dữ liệu cụ thể còn pending.


| Mã | Nội dung |
| --- | --- |
| BR-EXPORT-001 | Không chọn phiếu: toàn bộ kết quả lọc |
| BR-EXPORT-002 | Có chọn: chỉ xuất phiếu đã chọn |
| BR-EXPORT-003 | Không giới hạn theo trang |
| BR-EXPORT-004 | Excel giữ kiểu số, tiền, ngày |
| BR-EXPORT-005 | Không xuất dữ liệu trái quyền |
| BR-EXPORT-006 | Không đổi trạng thái phiếu |
| BR-EXPORT-007 | Không có dữ liệu thì thông báo |
| BR-EXPORT-008 | Ngăn Formula Injection trong Excel/CSV |
| BR-EXPORT-009 | Mẫu xuất độc lập với cột UI |
| BR-EXPORT-010 | Hỗ trợ XLSX và CSV |
| BR-EXPORT-011 | CSV UTF-8 (BOM đề xuất) |
| BR-EXPORT-012 | Chọn loại xuất rồi định dạng |
| BR-EXPORT-013 | Xuất từ chi tiết chỉ dữ liệu chi tiết phiếu hiện tại |

Tổng quan: một dòng mỗi phiếu. Chi tiết: một dòng mỗi SKU của phiếu, lặp mã phiếu. Hai loại đều hỗ trợ XLSX/CSV. Tên file đề xuất `PhieuKiemKho_TongQuan_YYYYMMDD.xlsx` hoặc `PhieuKiemKho_ChiTiet_YYYYMMDD.csv` (đuôi theo lựa chọn).
Mẫu cột chưa chính thức, chờ file gốc DEP-IC-012:
- Tổng quan: 15 cột dữ liệu của Screen Spec, không gồm checkbox/ngôi sao, thứ tự và nhãn pending.
- Chi tiết: mã phiếu, ngày tạo, người tạo, ngày cân bằng, người cân bằng, trạng thái, mã SKU, tên hàng, ĐVT, tồn đối chiếu, thực tế, SL lệch, giá vốn, giá trị lệch, ghi chú.
Các cột tiền phải lọc theo quyền. Phiếu không dòng, định dạng ngày/tiền, cấu trúc sheet và cột chính thức chờ mẫu. Không âm thầm mở rộng phạm vi xuất nếu các phiếu được chọn mất quyền; báo lỗi hoặc yêu cầu chọn lại (khuyến nghị an toàn).
