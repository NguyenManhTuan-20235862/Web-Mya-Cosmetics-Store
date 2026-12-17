# SCR-IC-001 — Danh sách phiếu kiểm kho v1.0

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Trạng thái:** Baseline phạm vi chức năng và UI; chưa production-ready. 44/49 quyết định ở vòng danh sách; cập nhật thêm IC-DEC-21–25 cho cả module. Ngày 01/12/2026.
**Module:** MOD-INVENTORY / SUB-STOCKTAKE. Route đề xuất `/inventory/stocktakes`. Một cửa hàng, một kho. Actor: chủ shop và nhân viên được cấp quyền.
**Nguồn:** [Phân tích tham chiếu](../../../01-reference-analysis/hang-hoa/kiem-kho/danh-sach-phieu.md); hai vòng xác nhận trong chat và bản SCR-IC-001 v1.0. Hàng hóa là menu cha không có trang riêng; giữ Danh sách hàng hóa, Thiết lập giá, Kiểm kho; không triển khai Xuất dùng nội bộ, Xuất hủy.

## 1. Phạm vi, bố cục và điều hướng
Mục tiêu: quản lý, tìm kiếm, truy xuất phiếu và chênh lệch kiểm đếm, thao tác theo trạng thái và quyền. Desktop: Header / Navigation dùng chung; tiêu đề Phiếu kiểm kho, ô tìm theo mã phiếu, thanh công cụ + Kiểm kho, Xuất file, Thiết lập cột; sidebar trái ngày tạo, trạng thái, người tạo; bảng bên phải, chi tiết inline; phân trang và số phiếu đã chọn phía dưới. Bánh răng và dấu hỏi loại bỏ nếu không có nhu cầu; icon cạnh thanh tìm kiếm pending, chưa triển khai. + Kiểm kho mở [SCR-IC-002](SCR-IC-002-create-stocktake.md). Không tạo route chi tiết độc lập.


| Region ID | Thành phần |
| --- | --- |
| RG-IC-001 | Global Header |
| RG-IC-002 | Global Navigation |
| RG-IC-003 | Tiêu đề Phiếu kiểm kho |
| RG-IC-004 | Sidebar bộ lọc |
| RG-IC-005 | Thanh tìm kiếm |
| RG-IC-006 | Thanh công cụ |
| RG-IC-007 | Bảng danh sách |
| RG-IC-008 | Chi tiết inline |
| RG-IC-009 | Phân trang và số phiếu được chọn |

## 2. Bảng dữ liệu
Mỗi hàng là một phiếu. 15 cột cấu hình, 2 cột tương tác cố định. Thời gian là ngày tạo, định dạng DD/MM/YYYY HH:mm; tiền VND có phân cách hàng nghìn; số lượng có thể có dấu và phần thập phân theo đơn vị cơ sở. Dữ liệu chưa xác định hiển thị `—`, không giả thành 0. Phiếu tạm chưa có người/ngày cân bằng. Phiếu đã cân bằng/đã hủy giữ lịch sử. Mã KK; tự sinh khi lưu lần đầu, không sửa; độ dài/sequence còn chờ kỹ thuật. Hỗ trợ cuộn ngang vùng bảng.


| ID | Cột | Kiểu | Mặc định |
| --- | --- | --- | --- |
| COL-IC-001 | Checkbox | Boolean | Có |
| COL-IC-002 | Ngôi sao | Boolean | Có |
| COL-IC-003 | Mã kiểm kho | String | Có |
| COL-IC-004 | Thời gian | DateTime | Có |
| COL-IC-005 | Người tạo | String | Không |
| COL-IC-006 | Người cân bằng | String | Không |
| COL-IC-007 | Tổng thực tế | Currency | Có |
| COL-IC-008 | Tổng chênh lệch | Decimal — chênh lệch ròng | Có |
| COL-IC-009 | Tổng giá trị lệch | Currency — giá trị lệch ròng | Không |
| COL-IC-010 | SL lệch tăng | Decimal | Có |
| COL-IC-011 | Tổng giá trị tăng | Currency | Không |
| COL-IC-012 | SL lệch giảm | Decimal | Có |
| COL-IC-013 | Tổng giá trị giảm | Currency | Không |
| COL-IC-014 | Ngày cân bằng | DateTime | Có |
| COL-IC-015 | SL thực tế | Decimal | Có |
| COL-IC-016 | Ghi chú | String | Có |
| COL-IC-017 | Trạng thái | Enum | Có |

## 3. Tính năng và quy tắc
- [Danh sách, tìm kiếm, lọc, phân trang, đánh dấu, lựa chọn](../../../03-feature-specs/hang-hoa/kiem-kho/list-and-filters.md)
- [Chi tiết, thao tác, sao chép, hủy, lưu, in, xuất, tạo phiếu tự động](../../../03-feature-specs/hang-hoa/kiem-kho/stocktake-actions.md)
- [Cấu hình cột](../../../03-feature-specs/common/FT-COMMON-002-column-settings.md); [Xuất dữ liệu](../../../03-feature-specs/common/FT-COMMON-003-export-data.md).
- [Stocktake Business Rules](../../../04-business-rules/stocktake-rules.md); [Inventory](../../../04-business-rules/inventory-rules.md); [Activity](../../../04-business-rules/activity-rules.md).

## 4. Chi tiết phiếu — dữ liệu logic
Tab Thông tin, mã/trạng thái, người tạo/ngày tạo, người cân bằng/ngày cân bằng, bảng SKU, ghi chú, bốn số tổng, thanh thao tác. Bảng SKU: mã hàng, tên hàng, tồn đối chiếu, thực tế, SL lệch; hai ô tìm kiếm mã/tên trong phiếu. Không thay đổi tổng toàn phiếu khi lọc bảng con. Ví dụ quan sát: TTJM500, tồn -5, thực tế 11, lệch +16. Ghi chú: Phiếu kiểm kho được tạo tự động khi cập nhật Hàng hóa: TTJM500.


| Đối tượng | Trường logic |
| --- | --- |
| Phiếu | ID, mã, trạng thái, người tạo, ngày tạo, người cân bằng (nullable), ngày cân bằng (nullable), nguồn, ghi chú, người/thời điểm sửa gần nhất |
| Dòng hàng | SKU ID, mã và tên lịch sử, ĐVT, tồn hệ thống đối chiếu, số thực tế (nullable), số lệch (nullable), giá vốn ghi nhận (nullable), giá trị lệch (nullable) |
| Audit | Người sửa, thời điểm, nội dung ghi chú trước/sau |

Đây là dữ liệu logic, không phải schema DB/API. Các chỉ số tiền lấy từ Inventory, không tự tính giá vốn từ giá bán. Tổng chênh lệch ròng và Tổng giá trị lệch có dấu đã chốt theo BR-IC-066–068; giá vốn tồn âm vẫn pending.

## 5. Phân quyền
Tách nhóm quyền xem phiếu; lập; sửa phiếu tạm; sửa ghi chú phiếu cân bằng; cân bằng; hủy; sao chép; xuất; in; xem giá vốn; điều chỉnh tồn trực tiếp. Permission code và ma trận vai trò chờ DEP-IC-010. Backend kiểm tra từng thao tác và từng trường giá trị, không chỉ ẩn UI. Người không có quyền xem giá vốn không nhận dữ liệu đó qua API, xuất hoặc in.

## 6. Trạng thái màn hình


| Mã | Nội dung |
| --- | --- |
| ST-IC-001 | Loading: skeleton bảng |
| ST-IC-002 | Success: hiển thị danh sách |
| ST-IC-003 | Empty: chưa có phiếu |
| ST-IC-004 | No Search Results: không có kết quả |
| ST-IC-005 | Expanded: chi tiết inline |
| ST-IC-006 | Detail Loading: đang tải chi tiết |
| ST-IC-007 | Detail Error: lỗi riêng chi tiết, thử lại |
| ST-IC-008 | Selected: hiển thị tổng số chọn |
| ST-IC-009 | Exporting: đang tạo file |
| ST-IC-010 | Unauthorized: từ chối truy cập |
| ST-IC-011 | Error: báo lỗi và thử lại |
| ST-IC-012 | Saving Note: đang lưu |
| ST-IC-013 | Save Error: giữ nội dung nhập |
| ST-IC-014 | Conflict: thông báo dữ liệu đã thay đổi |

## 7. Responsive và accessibility
Desktop ≥1024: sidebar và bảng; Tablet 768–1023: sidebar thu gọn; Mobile 320–767: drawer lọc, danh sách thu gọn hoặc cuộn ngang riêng. Chi tiết Figma pending. Không tràn ngang toàn trang, trạng thái có nhãn không chỉ màu, điều khiển mở chi tiết dùng được bằng bàn phím và công bố trạng thái mở/đóng. Header/navigation dùng chung.

## 8. Luồng, nghiệm thu và quản lý
- [Luồng và state machine](../../../05-user-flows/hang-hoa/kiem-kho/stocktake-flow.md)
- [82 AC](../../../06-testing/hang-hoa/kiem-kho/list-acceptance-criteria.md), [51 TC và 48 EC](../../../06-testing/hang-hoa/kiem-kho/list-test-cases.md); đây là kịch bản đặc tả, chưa chạy test.
- [Decision Log](../../../07-management/decision-log.md), [Dependency Register](../../../07-management/dependency-register.md).
- v0.1 phân tích ảnh; v0.2 xác nhận vòng 1; v1.0 xác nhận vòng 2. Không cho hủy phiếu đã cân bằng trong phạm vi hiện tại (IC-DEC-24), lập phiếu mới khi sai. Công thức tổng đã chốt; mẫu xuất cuối và các phụ thuộc định giá/RBAC còn pending.
